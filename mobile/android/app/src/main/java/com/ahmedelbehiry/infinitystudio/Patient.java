package com.ahmedelbehiry.infinitystudio;

import android.net.Uri;

import androidx.annotation.OptIn;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.datasource.DataSource;
import androidx.media3.datasource.DataSpec;
import androidx.media3.datasource.HttpDataSource;
import androidx.media3.datasource.TransferListener;

import java.io.IOException;
import java.io.InterruptedIOException;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * The line of a film from a server that allows one at a time. A jump inside the film shuts one line and opens the next, and the server may
 * still count the first for a moment. The refusal is waited out here, because a player that hears of it begins the file again and breaks.
 */
@OptIn(markerClass = UnstableApi.class)
final class Patient implements DataSource {
    private static final int MOST = 6;
    private final DataSource line;
    private final AtomicBoolean known;

    private Patient(DataSource line, AtomicBoolean known) {
        this.line = line;
        this.known = known;
    }

    /** `known` tells that the server gave this film before. A server that never did is believed at once. */
    static DataSource.Factory over(DataSource.Factory lines, boolean known) {
        AtomicBoolean all = new AtomicBoolean(known);
        return () -> new Patient(lines.createDataSource(), all);
    }

    @Override
    public long open(DataSpec what) throws IOException {
        for (int k = 1; ; k++) {
            try {
                long n = line.open(what);
                known.set(true);
                return n;
            } catch (HttpDataSource.InvalidResponseCodeException e) {
                line.close();
                if (!known.get() || k >= MOST || !Net.busy(e.responseCode)) throw e;
                try {
                    Thread.sleep(400L * k);
                } catch (InterruptedException stopped) {
                    Thread.currentThread().interrupt();
                    throw new InterruptedIOException();
                }
            }
        }
    }

    @Override
    public void addTransferListener(TransferListener ear) {
        line.addTransferListener(ear);
    }

    @Override
    public int read(byte[] to, int at, int most) throws IOException {
        return line.read(to, at, most);
    }

    @Override
    public Uri getUri() {
        return line.getUri();
    }

    @Override
    public Map<String, List<String>> getResponseHeaders() {
        return line.getResponseHeaders();
    }

    @Override
    public void close() throws IOException {
        line.close();
    }
}
