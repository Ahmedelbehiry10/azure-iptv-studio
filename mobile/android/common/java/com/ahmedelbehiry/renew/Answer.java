package com.ahmedelbehiry.renew;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** What Android says of the new version. */
public final class Answer extends BroadcastReceiver {
    @Override
    public void onReceive(Context from, Intent what) {
        Shop shop = Shop.of(from);
        if (Intent.ACTION_MY_PACKAGE_REPLACED.equals(what.getAction())) {
            shop.rounds();
            shop.stands();
        } else shop.answered(what);
    }
}
