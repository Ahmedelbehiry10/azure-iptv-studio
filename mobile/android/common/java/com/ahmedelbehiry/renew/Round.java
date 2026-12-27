package com.ahmedelbehiry.renew;

import android.app.job.JobParameters;
import android.app.job.JobService;

/** A few times a day it looks for a newer version, also while the app is shut. */
public final class Round extends JobService {
    @Override
    public boolean onStartJob(JobParameters job) {
        new Thread(() -> {
            try {
                Shop.of(this).round();
            } finally {
                jobFinished(job, false);
            }
        }, "renew-round").start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters job) {
        return false;
    }
}
