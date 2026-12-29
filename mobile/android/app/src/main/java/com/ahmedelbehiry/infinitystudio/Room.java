package com.ahmedelbehiry.infinitystudio;

import android.content.Context;
import android.media.MediaCodecInfo;
import android.media.MediaCodecList;
import android.media.MediaFormat;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.os.Build;
import android.util.Base64;

import com.google.zxing.BinaryBitmap;
import com.google.zxing.DecodeHintType;
import com.google.zxing.PlanarYUVLuminanceSource;
import com.google.zxing.ReaderException;
import com.google.zxing.common.HybridBinarizer;
import com.google.zxing.qrcode.QRCodeReader;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.Proxy;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Pattern;

/** What the page asks of the phone about a room: a word with a host on the home network, and the reading of a code. */
final class Room {
    /** A private address and a port, and nothing after them: the page can reach no other place through here. */
    private static final Pattern HOME = Pattern.compile("http://(?:(?:10|127)(?:\\.\\d{1,3}){3}|192\\.168(?:\\.\\d{1,3}){2}|172\\.(?:1[6-9]|2\\d|3[01])(?:\\.\\d{1,3}){2}):\\d{2,5}");
    private static final Pattern SEAT = Pattern.compile("[0-9a-f]{48}");
    private static final int MOST = 4_000_000;

    static final class Answer {
        final int status;
        final String text;

        Answer(int status, String text) {
            this.status = status;
            this.text = text;
        }
    }

    private Room() {}

    /** Whether it is a part of the device, and not a program that the processor runs. */
    static boolean hard(MediaCodecInfo one) {
        String name = one.getName().toLowerCase(Locale.ROOT);
        return Build.VERSION.SDK_INT >= 29 ? one.isHardwareAccelerated() : !name.startsWith("omx.google.") && !name.startsWith("c2.android.");
    }

    /** Whether this device has a part of its own that makes H.264. */
    static boolean card() {
        for (MediaCodecInfo one : new MediaCodecList(MediaCodecList.REGULAR_CODECS).getCodecInfos()) {
            if (!one.isEncoder()) continue;
            for (String kind : one.getSupportedTypes()) {
                if (!kind.equalsIgnoreCase(MediaFormat.MIMETYPE_VIDEO_AVC)) continue;
                if (hard(one)) return true;
            }
        }
        return false;
    }

    static Answer signal(Context context, String base, String seat, String body, int ms) throws IOException {
        if (!HOME.matcher(base).matches() || !SEAT.matcher(seat).matches()) throw new IOException("address");
        URL url = new URL(base + "/signal");
        Network wifi = home(context);
        HttpURLConnection line = (HttpURLConnection) (wifi != null ? wifi.openConnection(url, Proxy.NO_PROXY) : url.openConnection(Proxy.NO_PROXY));
        try {
            byte[] out = body.getBytes(StandardCharsets.UTF_8);
            line.setConnectTimeout(Math.min(ms, 6000));
            line.setReadTimeout(Math.max(1000, Math.min(ms, 30000)));
            line.setInstanceFollowRedirects(false);
            line.setUseCaches(false);
            line.setRequestMethod("POST");
            line.setDoOutput(true);
            line.setFixedLengthStreamingMode(out.length);
            // The host only listens to its own page. The app is that page here.
            line.setRequestProperty("Origin", base);
            line.setRequestProperty("Content-Type", "application/json");
            line.setRequestProperty("X-Seat", seat);
            line.getOutputStream().write(out);
            int status = line.getResponseCode();
            InputStream in = status < 400 ? line.getInputStream() : line.getErrorStream();
            return new Answer(status, in == null ? "" : read(in));
        } finally {
            line.disconnect();
        }
    }

    private static String read(InputStream in) throws IOException {
        ByteArrayOutputStream all = new ByteArrayOutputStream();
        byte[] part = new byte[16384];
        for (int n; (n = in.read(part)) > 0; ) {
            all.write(part, 0, n);
            if (all.size() > MOST) throw new IOException("size");
        }
        return new String(all.toByteArray(), StandardCharsets.UTF_8);
    }

    /** The home network, also when it has no internet and the phone would rather use its own line. */
    private static Network home(Context context) {
        ConnectivityManager all = context.getSystemService(ConnectivityManager.class);
        if (all == null) return null;
        Network cable = null;
        for (Network n : all.getAllNetworks()) {
            NetworkCapabilities can = all.getNetworkCapabilities(n);
            if (can == null || can.hasTransport(NetworkCapabilities.TRANSPORT_VPN)) continue;
            if (can.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) return n;
            if (can.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET)) cable = n;
        }
        return cable;
    }

    /** `gray`: one byte for each point, in base64. */
    static String code(String gray, int width, int height) {
        if (width < 21 || height < 21 || width > 1024 || height > 1024) return "";
        byte[] points = Base64.decode(gray, Base64.DEFAULT);
        if (points.length != width * height) return "";
        PlanarYUVLuminanceSource picture = new PlanarYUVLuminanceSource(points, width, height, 0, 0, width, height, false);
        try {
            return new QRCodeReader().decode(new BinaryBitmap(new HybridBinarizer(picture)), Map.of(DecodeHintType.TRY_HARDER, true)).getText();
        } catch (ReaderException none) {
            return "";
        }
    }
}
