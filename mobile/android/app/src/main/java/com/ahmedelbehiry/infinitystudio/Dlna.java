package com.ahmedelbehiry.infinitystudio;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** A television that is told over UPnP what to play. Almost every smart television is one. */
final class Dlna implements Tv.Screen {
    private static final List<List<String>> NAMES = List.of(
            List.of(Relay.HLS, "application/x-mpegurl", "audio/mpegurl", "audio/x-mpegurl", "video/m3u8", "video/x-mpegurl", "application/mpegurl"),
            List.of("video/mp4", "video/x-mp4", "video/mpeg4", "video/mpg4", "video/m4v", "video/x-m4v"),
            List.of("video/x-matroska", "video/x-mkv", "video/mkv"),
            List.of("video/mp2t", "video/vnd.dlna.mpeg-tts", "video/mpeg-tts", "video/mpeg"),
            List.of("video/x-msvideo", "video/avi", "video/msvideo"), List.of("video/quicktime", "video/mov"));
    private final Tv.Device d;
    private final Tv.Film f;
    private boolean moved, was;
    private int volume = -1, quiet;
    private long heard;
    private double at, whole;

    Dlna(Tv.Device d, Tv.Film f, Relay relay) throws IOException {
        this.d = d;
        this.f = f;
        at = f.at;
        moved = f.at <= 5;
        String mime = mime(f.mime, d.takes);
        String about = "<DIDL-Lite xmlns=\"urn:schemas-upnp-org:metadata-1-0/DIDL-Lite/\" xmlns:dc=\"http://purl.org/dc/elements/1.1/\" xmlns:upnp=\"urn:schemas-upnp-org:metadata-1-0/upnp/\"><item id=\"1\" parentID=\"0\" restricted=\"1\"><dc:title>" + safe(f.title) + "</dc:title><upnp:class>object.item.videoItem</upnp:class><res protocolInfo=\"http-get:*:" + safe(mime) + ":*\">" + safe(f.address) + "</res></item></DIDL-Lite>";
        relay.asked = 0;
        say("SetAVTransportURI", "CurrentURI", f.address, "CurrentURIMetaData", about);
        for (int turn = 0; ; turn++) try {
            say("Play", "Speed", "1");
            break;
        } catch (IOException e) {
            // It may still be opening the film.
            if (turn >= 2) throw e;
            rest(700);
        }
        // It says yes before it looks at the film. It has the film when it has asked for it.
        for (int i = 0; relay.asked == 0; i++) {
            if (i > 75) throw new IOException("unasked");
            rest(200);
        }
    }

    private static void rest(long ms) throws IOException {
        try {
            Thread.sleep(ms);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IOException("over");
        }
    }

    /** The name of the format that this television lists, when it lists it under another one. */
    static String mime(String own, Set<String> takes) {
        if (takes.isEmpty() || takes.contains(own) || takes.contains("*")) return own;
        for (List<String> family : NAMES) if (family.contains(own)) for (String name : family) if (takes.contains(name)) return name;
        return own;
    }

    static String safe(String s) {
        return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;").replaceAll("[\\x00-\\x08\\x0b\\x0c\\x0e-\\x1f]", "");
    }

    static String tag(String xml, String name) {
        Matcher m = Pattern.compile("<(?:[\\w-]+:)?" + name + "\\b[^>]*>([^<]*)</(?:[\\w-]+:)?" + name + ">", Pattern.CASE_INSENSITIVE).matcher(xml);
        return m.find() ? m.group(1).replace("&lt;", "<").replace("&gt;", ">").replace("&quot;", "\"").replace("&apos;", "'").replace("&amp;", "&").trim() : "";
    }

    private static String service(String xml, String name) {
        Matcher m = Pattern.compile("<service(?:\\s[^>]*)?>.*?</service>", Pattern.CASE_INSENSITIVE | Pattern.DOTALL).matcher(xml);
        while (m.find()) if (m.group().matches("(?s).*urn:schemas-upnp-org:service:" + name + ":[1-9].*")) return m.group();
        return "";
    }

    /** Null when what stands at the address is no screen. */
    static Tv.Device read(String address, String ip) throws IOException {
        URL from = new URL(address);
        if (!"http".equals(from.getProtocol()) || !from.getHost().equals(ip) || from.getUserInfo() != null) return null;
        String xml = text(open(from), 200000), play = service(xml, "AVTransport");
        if (play.isEmpty()) return null;
        String root = tag(xml, "URLBase");
        URL base = root.isEmpty() ? from : new URL(root);
        Tv.Device d = new Tv.Device();
        d.kind = "dlna";
        d.ip = ip;
        d.control = inside(base, play, ip);
        if (d.control == null) return null;
        d.service = tag(play, "serviceType");
        String name = tag(xml, "friendlyName");
        d.name = name.isEmpty() ? "تليفزيون" : name.substring(0, Math.min(90, name.length()));
        d.port = new URL(d.control).getPort();
        String sound = service(xml, "RenderingControl"), kinds = service(xml, "ConnectionManager");
        if (!sound.isEmpty()) {
            d.sound = inside(base, sound, ip);
            d.soundService = tag(sound, "serviceType");
        }
        String asks = kinds.isEmpty() ? null : inside(base, kinds, ip);
        if (asks != null) try {
            Set<String> takes = new HashSet<>();
            for (String one : tag(soap(asks, tag(kinds, "serviceType"), "GetProtocolInfo"), "Sink").split(",")) {
                String[] p = one.split(":");
                if (p.length > 2) takes.add(p[2].trim().toLowerCase(Locale.ROOT));
            }
            d.takes = takes;
        } catch (IOException silent) {
            // It is asked with the usual names.
        }
        return d;
    }

    private static String inside(URL base, String service, String ip) throws IOException {
        URL u = new URL(base, tag(service, "controlURL"));
        return "http".equals(u.getProtocol()) && u.getHost().equals(ip) && u.getUserInfo() == null ? u.toString() : null;
    }

    private static HttpURLConnection open(URL u) throws IOException {
        HttpURLConnection line = (HttpURLConnection) u.openConnection();
        line.setInstanceFollowRedirects(false);
        line.setConnectTimeout(1900);
        line.setReadTimeout(5500);
        return line;
    }

    private static String text(HttpURLConnection line, int most) throws IOException {
        boolean good = line.getResponseCode() < 400;
        try (InputStream in = good ? line.getInputStream() : line.getErrorStream()) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] b = new byte[8192];
            for (int n; in != null && (n = in.read(b)) > 0 && out.size() < most; ) out.write(b, 0, n);
            String s = out.toString("UTF-8");
            if (good) return s;
            String code = tag(s, "errorCode");
            if (code.matches("704|714|715|716")) throw new Tv.Unknown();
            throw new IOException("upnp " + code);
        } finally {
            line.disconnect();
        }
    }

    private static String soap(String control, String service, String action, String... fields) throws IOException {
        StringBuilder s = new StringBuilder("<?xml version=\"1.0\" encoding=\"utf-8\"?><s:Envelope xmlns:s=\"http://schemas.xmlsoap.org/soap/envelope/\" s:encodingStyle=\"http://schemas.xmlsoap.org/soap/encoding/\"><s:Body><u:").append(action).append(" xmlns:u=\"").append(safe(service)).append("\">");
        for (int i = 0; i + 1 < fields.length; i += 2) s.append('<').append(fields[i]).append('>').append(safe(fields[i + 1])).append("</").append(fields[i]).append('>');
        byte[] body = s.append("</u:").append(action).append("></s:Body></s:Envelope>").toString().getBytes(StandardCharsets.UTF_8);
        HttpURLConnection line = open(new URL(control));
        line.setRequestMethod("POST");
        line.setDoOutput(true);
        line.setFixedLengthStreamingMode(body.length);
        line.setRequestProperty("Content-Type", "text/xml; charset=\"utf-8\"");
        line.setRequestProperty("SOAPACTION", "\"" + service + "#" + action + "\"");
        try (OutputStream out = line.getOutputStream()) {
            out.write(body);
        }
        return text(line, 200000);
    }

    private String say(String action, String... fields) throws IOException {
        return soap(d.control, d.service, action, with("InstanceID", "0", fields));
    }

    private String sound(String action, String... fields) throws IOException {
        if (d.sound == null) throw new IOException("sound");
        return soap(d.sound, d.soundService, action, with("InstanceID", "0", with("Channel", "Master", fields)));
    }

    private static String[] with(String key, String value, String[] rest) {
        String[] all = new String[rest.length + 2];
        all[0] = key;
        all[1] = value;
        System.arraycopy(rest, 0, all, 2, rest.length);
        return all;
    }

    static String clock(double s) {
        long n = Math.max(0, (long) s);
        return String.format(Locale.ROOT, "%02d:%02d:%02d", n / 3600, n / 60 % 60, n % 60);
    }

    static double seconds(String s) {
        Matcher m = Pattern.compile("^(\\d+):(\\d{1,2}):(\\d{1,2})").matcher(s);
        return m.find() ? Integer.parseInt(m.group(1)) * 3600 + Integer.parseInt(m.group(2)) * 60 + Integer.parseInt(m.group(3)) : -1;
    }

    @Override
    public void act(String what, double value) throws IOException {
        switch (what) {
            case "play" -> say("Play", "Speed", "1");
            case "pause" -> say("Pause");
            case "seek" -> {
                say("Seek", "Unit", "REL_TIME", "Target", clock(value));
                at = value;
                moved = true;
            }
            case "volume" -> {
                sound("SetVolume", "DesiredVolume", String.valueOf(Math.round(value)));
                volume = (int) Math.round(value);
            }
            default -> throw new IOException("op");
        }
    }

    @Override
    public Tv.Now now() throws IOException {
        String state = tag(say("GetTransportInfo"), "CurrentTransportState");
        boolean playing = "PLAYING".equals(state), out = "STOPPED".equals(state) || "NO_MEDIA_PRESENT".equals(state);
        if (playing) was = true;
        if (!out && !f.live) {
            String info = "";
            try {
                info = say("GetPositionInfo");
            } catch (IOException silent) {
                // The place stays as it was told last.
            }
            double t = seconds(tag(info, "RelTime")), d = seconds(tag(info, "TrackDuration"));
            if (t >= 0 && (moved || t >= f.at - 3)) at = t;
            if (d > 0) whole = d;
            // It starts at the beginning: the place that was reached is asked for as soon as it plays.
            if (playing && !moved) {
                moved = true;
                try {
                    act("seek", f.at);
                } catch (IOException cannot) {
                    at = Math.max(0, t);
                }
            }
        }
        if (d.sound != null && System.currentTimeMillis() - heard > 4000) {
            heard = System.currentTimeMillis();
            try {
                String v = tag(sound("GetVolume"), "CurrentVolume");
                if (v.matches("\\d{1,3}")) volume = Integer.parseInt(v);
            } catch (IOException silent) {
                // It has no sound that can be asked.
            }
        }
        // Some take the address, look at the film and quietly give up.
        quiet = out && !was ? quiet + 1 : 0;
        if (quiet >= 5) throw new Tv.Unknown();
        Tv.Now n = new Tv.Now();
        n.phase = playing ? "playing" : "PAUSED_PLAYBACK".equals(state) ? "paused" : out && was ? "stopped" : "loading";
        n.at = at;
        n.whole = whole;
        n.volume = volume;
        return n;
    }

    @Override
    public void stop() {
        try {
            say("Stop");
        } catch (IOException off) {
            // It is off already.
        }
    }
}
