package dev.crumbkins.game;

import android.widget.Toast;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * The updater for the web app (main.ts: window.Capacitor.Plugins.Updater; docs/RELEASE_PIPELINE.md). check() asks GitHub
 * for the newest release's build number, once a launch, on a GitHub build only (a build made on the PC has version
 * code 1 and never asks); nothing is sent but the request. install() downloads, checks and installs it (ApkUpdater),
 * with "progress" events (0..1, or -1: not downloading).
 */
@CapacitorPlugin(name = "Updater")
public class UpdaterPlugin extends Plugin {
    static final String REPO = "rockenrooster/kitten-snacks";
    static final String ASSET = "kitten-snacks.apk";

    @PluginMethod
    public void check(PluginCall call) {
        final long current = ApkUpdater.thisBuild(getContext());
        if (current <= 1) {
            JSObject r = new JSObject();
            r.put("current", current);
            r.put("latest", 0);
            call.resolve(r);
            return;
        }
        new Thread(() -> {
            JSObject r = new JSObject();
            r.put("current", current);
            r.put("latest", ApkUpdater.latestBuild(REPO));
            call.resolve(r);
        }, "update-check").start();
    }

    @PluginMethod
    public void install(PluginCall call) {
        getActivity().runOnUiThread(() -> ApkUpdater.downloadAndInstall(getActivity(), REPO, ASSET, new ApkUpdater.Listener() {
            @Override
            public void onProgress(float fraction) {
                JSObject e = new JSObject();
                e.put("fraction", fraction);
                notifyListeners("progress", e);
            }

            @Override
            public void onFailed(String reason) {
                JSObject e = new JSObject();
                e.put("fraction", -1);
                e.put("reason", reason);
                notifyListeners("progress", e);
                Toast.makeText(getContext(), "Update not installed: " + reason, Toast.LENGTH_LONG).show();
            }
        }));
        call.resolve();
    }
}
