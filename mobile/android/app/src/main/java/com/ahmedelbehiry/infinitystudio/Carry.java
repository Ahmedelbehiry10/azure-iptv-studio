package com.ahmedelbehiry.infinitystudio;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.media.MediaCodec;
import android.media.MediaExtractor;
import android.media.MediaFormat;
import android.media.MediaMuxer;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.os.ParcelFileDescriptor;
import android.provider.MediaStore;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.ByteBuffer;

/** Takes a film that is kept in the app into the Downloads folder of the phone, as one file that every other app can open. */
final class Carry {
    interface Watch {
        /** False when the person took the film away meanwhile. */
        boolean at(long bytes);
    }

    private Carry() {
    }

    /** What the file is, by its first bytes: its server may have given it another name. */
    static String kind(byte[] b, int n) {
        if (n >= 8 && b[4] == 'f' && b[5] == 't' && b[6] == 'y' && b[7] == 'p') return "mp4";
        if (n >= 4 && (b[0] & 255) == 0x1a && (b[1] & 255) == 0x45 && (b[2] & 255) == 0xdf && (b[3] & 255) == 0xa3) return "mkv";
        if (n >= 12 && b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F' && b[8] == 'A' && b[9] == 'V' && b[10] == 'I') return "avi";
        if (n >= 3 && b[0] == 'F' && b[1] == 'L' && b[2] == 'V') return "flv";
        if (n >= 1 && b[0] == 0x47 && (n < 189 || b[188] == 0x47)) return "ts";
        return "";
    }

    /** A name that every folder takes. */
    static String name(String title, String end) {
        String t = title.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", " ").replaceAll("\\s+", " ").trim().replaceAll("^[. ]+|[. ]+$", "");
        // A file name has room for 255 bytes, and an Arabic letter takes two.
        while (t.getBytes(java.nio.charset.StandardCharsets.UTF_8).length > 180) t = t.substring(0, t.offsetByCodePoints(t.length(), -1)).trim();
        return (t.isEmpty() ? "Infinity Studio" : t) + "." + end;
    }

    /** Where the file is now. `film` is one file, `parts` the folder of a film that came in pieces. Nothing is left behind when it does not succeed. */
    static Uri out(Context app, File film, File parts, String title, String ending, Watch watch) throws IOException {
        boolean cut = new File(parts, Pieces.LIST).exists();
        String voice = cut ? Pieces.voice(parts) : "", end;
        if (!voice.isEmpty()) end = "mp4";
        else if (cut) end = Pieces.boxed(parts) ? "mp4" : "ts";
        else {
            byte[] b = new byte[189];
            int n = 0;
            try (InputStream in = new FileInputStream(film)) {
                for (int k; n < b.length && (k = in.read(b, n, b.length - n)) > 0; ) n += k;
            }
            end = kind(b, n);
            if (end.isEmpty()) end = ending.matches("[a-z0-9]{2,4}") ? ending : "mp4";
        }
        long size = cut ? Pieces.weight(parts) : film.length();
        // The picture and its voice are put together beside the film first, and then into one file.
        if (Environment.getExternalStorageDirectory().getUsableSpace() < size * (voice.isEmpty() ? 1 : 2) + 100_000_000L) throw new IOException("full");
        String name = name(title, end);
        ContentResolver store = app.getContentResolver();
        Uri at;
        File plain = null;
        if (Build.VERSION.SDK_INT >= 29) {
            ContentValues v = new ContentValues();
            v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
            v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
            v.put(MediaStore.MediaColumns.IS_PENDING, 1);
            at = store.insert(MediaStore.Downloads.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), v);
            if (at == null) throw new IOException("full");
        } else {
            File folder = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
            if (!folder.isDirectory() && !folder.mkdirs()) throw new IOException("permission");
            plain = new File(folder, name);
            for (int k = 1; plain.exists(); k++) plain = new File(folder, name(title + " (" + k + ")", end));
            at = Uri.fromFile(plain);
        }
        boolean all = false;
        try {
            if (!voice.isEmpty()) join(store, at, plain, parts, voice, watch);
            else try (OutputStream to = plain == null ? store.openOutputStream(at, "w") : new FileOutputStream(plain)) {
                if (to == null) throw new IOException("full");
                if (cut) {
                    if (!Pieces.join(parts, "v", to, watch::at)) throw new IOException("stopped");
                } else copy(film, to, watch);
            }
            if (plain == null) {
                ContentValues v = new ContentValues();
                v.put(MediaStore.MediaColumns.IS_PENDING, 0);
                store.update(at, v, null, null);
            } else android.media.MediaScannerConnection.scanFile(app, new String[]{plain.getPath()}, null, null);
            all = true;
            return at;
        } catch (IllegalStateException | IllegalArgumentException odd) {
            // MediaMuxer and MediaExtractor say so when they do not know a kind of picture or sound.
            throw new IOException("kind", odd);
        } finally {
            if (!all) {
                if (plain != null) Pieces.wipe(plain);
                else store.delete(at, null, null);
            }
        }
    }

    private static void copy(File from, OutputStream to, Watch watch) throws IOException {
        byte[] b = new byte[262144];
        long done = 0;
        try (InputStream in = new FileInputStream(from)) {
            for (int n; (n = in.read(b)) > 0; ) {
                to.write(b, 0, n);
                done += n;
                if (!watch.at(done)) throw new IOException("stopped");
            }
        }
    }

    /** The voice of this film lies in files of its own: both are written into one film, as they are, with nothing made anew. */
    private static void join(ContentResolver store, Uri at, File plain, File parts, String voice, Watch watch) throws IOException {
        File picture = new File(parts, "whole.v"), sound = new File(parts, "whole.a");
        try {
            long[] was = {0};
            for (File f : new File[]{picture, sound}) {
                try (OutputStream to = new FileOutputStream(f)) {
                    if (!Pieces.join(parts, f == picture ? "v" : voice, to, n -> watch.at((was[0] + n) / 2))) throw new IOException("stopped");
                }
                was[0] += f.length();
            }
            try (ParcelFileDescriptor to = plain == null ? store.openFileDescriptor(at, "rw") : ParcelFileDescriptor.open(plain, ParcelFileDescriptor.MODE_READ_WRITE | ParcelFileDescriptor.MODE_CREATE)) {
                if (to == null) throw new IOException("full");
                mix(picture, sound, to, watch, was[0]);
            }
        } finally {
            Pieces.wipe(picture);
            Pieces.wipe(sound);
        }
    }

    private static int track(MediaExtractor from, String kind) {
        for (int k = 0; k < from.getTrackCount(); k++) {
            String m = from.getTrackFormat(k).getString(MediaFormat.KEY_MIME);
            if (m != null && m.startsWith(kind)) return k;
        }
        return -1;
    }

    private static void mix(File picture, File sound, ParcelFileDescriptor to, Watch watch, long whole) throws IOException {
        MediaExtractor v = new MediaExtractor(), a = new MediaExtractor();
        MediaMuxer film = new MediaMuxer(to.getFileDescriptor(), MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4);
        boolean begun = false;
        try {
            v.setDataSource(picture.getPath());
            a.setDataSource(sound.getPath());
            int x = track(v, "video/"), y = track(a, "audio/");
            if (x < 0 || y < 0) throw new IOException("kind");
            v.selectTrack(x);
            a.selectTrack(y);
            int[] into = {film.addTrack(v.getTrackFormat(x)), film.addTrack(a.getTrackFormat(y))};
            film.start();
            begun = true;
            ByteBuffer b = ByteBuffer.allocate(8_000_000);
            MediaCodec.BufferInfo one = new MediaCodec.BufferInfo();
            long done = 0;
            long[] last = {-1, -1};
            for (; ; ) {
                long tv = v.getSampleTime(), ta = a.getSampleTime();
                if (tv < 0 && ta < 0) break;
                // Side by side, so that a player finds both at the same place of the file.
                boolean see = ta < 0 || tv >= 0 && tv <= ta;
                MediaExtractor from = see ? v : a;
                int k = see ? 0 : 1, n = from.readSampleData(b, 0);
                if (n < 0) break;
                long t = from.getSampleTime();
                if (!see && t <= last[1]) t = last[1] + 1;
                last[k] = t;
                one.set(0, n, t, (from.getSampleFlags() & MediaExtractor.SAMPLE_FLAG_SYNC) != 0 ? MediaCodec.BUFFER_FLAG_KEY_FRAME : 0);
                film.writeSampleData(into[k], b, one);
                done += n;
                if (!watch.at((whole + Math.min(done, whole)) / 2)) throw new IOException("stopped");
                from.advance();
            }
            film.stop();
            begun = false;
        } finally {
            v.release();
            a.release();
            try {
                if (begun) film.stop();
            } catch (IllegalStateException broken) {
                // What went wrong before this is what is told.
            } finally {
                film.release();
            }
        }
    }

    /** Whether the file is still where it was taken to: the person may have moved or deleted it since. */
    static boolean there(Context app, String at) {
        Uri u = Uri.parse(at);
        if ("file".equals(u.getScheme())) return u.getPath() != null && new File(u.getPath()).canRead();
        try (ParcelFileDescriptor f = app.getContentResolver().openFileDescriptor(u, "r")) {
            return f != null;
        } catch (IOException | RuntimeException gone) {
            return false;
        }
    }

    static void drop(Context app, String at) {
        Uri u = Uri.parse(at);
        if ("file".equals(u.getScheme()) && u.getPath() != null) Pieces.wipe(new File(u.getPath()));
        else try {
            app.getContentResolver().delete(u, null, null);
        } catch (RuntimeException gone) {
            // It was taken away before.
        }
    }
}
