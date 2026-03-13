package com.lingji.app;

import android.content.Intent;
import android.util.Log;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "LingjiBridge")
public class LingjiBridgePlugin extends Plugin {
    
    private static final String TAG = "LingjiBridge";
    private static final int REQ_BIOMETRIC = 1001;
    
    @PluginMethod
    public void checkinComplete(PluginCall call) {
        String mood = call.getString("mood", "");
        int streak = call.getInt("streak", 0);
        
        // Notify widget service or broadcast for widgets
        Intent intent = new Intent("com.lingji.app.CHECKIN_COMPLETE");
        intent.putExtra("mood", mood);
        intent.putExtra("streak", streak);
        getContext().sendBroadcast(intent);
        
        call.resolve();
    }
    
    @PluginMethod
    public void diaryWritten(PluginCall call) {
        String mood = call.getString("mood");
        
        Intent intent = new Intent("com.lingji.app.DIARY_WRITTEN");
        intent.putExtra("mood", mood);
        getContext().sendBroadcast(intent);
        
        call.resolve();
    }
    
    @PluginMethod
    public void authStateChanged(PluginCall call) {
        String userId = call.getString("userId");
        String accessToken = call.getString("accessToken");
        
        // Store in secure preferences
        getContext().getSharedPreferences("lingji_auth", 0)
            .edit()
            .putString("user_id", userId)
            .putString("access_token", accessToken)
            .apply();
        
        call.resolve();
    }
    
    @PluginMethod
    public void verifyIdentity(PluginCall call) {
        String reason = call.getString("reason", "验证身份");
        String title = call.getString("title", "生物识别验证");
        String subtitle = call.getString("subtitle", "使用指纹或面部识别");
        String description = call.getString("description", "保护您的日记隐私");
        
        Intent intent = new Intent(getActivity(), BiometricActivity.class);
        intent.putExtra(BiometricActivity.EXTRA_REASON, reason);
        intent.putExtra(BiometricActivity.EXTRA_TITLE, title);
        intent.putExtra(BiometricActivity.EXTRA_SUBTITLE, subtitle);
        intent.putExtra(BiometricActivity.EXTRA_DESCRIPTION, description);
        
        startActivityForResult(call, intent, "biometricResult");
    }
    
    @ActivityCallback
    private void biometricResult(PluginCall call, ActivityResult result) {
        if (result.getResultCode() == android.app.Activity.RESULT_OK) {
            String authResult = result.getData() != null 
                ? result.getData().getStringExtra("result") 
                : BiometricActivity.RESULT_AUTH_FAILED;
            
            JSObject ret = new JSObject();
            ret.put("success", BiometricActivity.RESULT_AUTH_SUCCESS.equals(authResult));
            call.resolve(ret);
        } else {
            JSObject ret = new JSObject();
            ret.put("success", false);
            call.resolve(ret);
        }
    }
}
