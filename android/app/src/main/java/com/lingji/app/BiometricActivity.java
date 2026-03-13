package com.lingji.app;

import android.content.Intent;
import android.os.Bundle;
import android.provider.Settings;
import android.widget.Toast;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.annotation.NonNull;
import androidx.appcompat.app.AppCompatActivity;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import java.util.concurrent.Executor;

public class BiometricActivity extends AppCompatActivity {
    
    public static final String EXTRA_REASON = "reason";
    public static final String EXTRA_TITLE = "title";
    public static final String EXTRA_SUBTITLE = "subtitle";
    public static final String EXTRA_DESCRIPTION = "description";
    public static final String RESULT_AUTH_SUCCESS = "AUTH_SUCCESS";
    public static final String RESULT_AUTH_FAILED = "AUTH_FAILED";
    public static final String RESULT_AUTH_ERROR = "AUTH_ERROR";
    
    private BiometricPrompt biometricPrompt;
    private BiometricPrompt.PromptInfo promptInfo;
    
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        
        Intent intent = getIntent();
        String reason = intent.getStringExtra(EXTRA_REASON);
        String title = intent.getStringExtra(EXTRA_TITLE);
        String subtitle = intent.getStringExtra(EXTRA_SUBTITLE);
        String description = intent.getStringExtra(EXTRA_DESCRIPTION);
        
        Executor executor = ContextCompat.getMainExecutor(this);
        
        biometricPrompt = new BiometricPrompt(this, executor, 
            new BiometricPrompt.AuthenticationCallback() {
                @Override
                public void onAuthenticationError(int errorCode, @NonNull CharSequence errString) {
                    super.onAuthenticationError(errorCode, errString);
                    setResult(RESULT_CANCELED);
                    finish();
                }

                @Override
                public void onAuthenticationSucceeded(@NonNull BiometricPrompt.AuthenticationResult result) {
                    super.onAuthenticationSucceeded(result);
                    Intent resultIntent = new Intent();
                    resultIntent.putExtra("result", RESULT_AUTH_SUCCESS);
                    setResult(RESULT_OK, resultIntent);
                    finish();
                }

                @Override
                public void onAuthenticationFailed() {
                    super.onAuthenticationFailed();
                    // Don't finish on failure, let user retry
                }
            });

        promptInfo = new BiometricPrompt.PromptInfo.Builder()
            .setTitle(title != null ? title : "生物识别验证")
            .setSubtitle(subtitle != null ? subtitle : "验证身份以继续")
            .setDescription(description != null ? description : "使用指纹或面部识别")
            .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG | BiometricManager.Authenticators.DEVICE_CREDENTIAL)
            .setConfirmationRequired(false)
            .build();

        checkBiometricSupport();
    }
    
    private void checkBiometricSupport() {
        BiometricManager biometricManager = BiometricManager.from(this);
        int canAuthenticate = biometricManager.canAuthenticate(
            BiometricManager.Authenticators.BIOMETRIC_STRONG | BiometricManager.Authenticators.DEVICE_CREDENTIAL
        );
        
        switch (canAuthenticate) {
            case BiometricManager.BIOMETRIC_SUCCESS:
                biometricPrompt.authenticate(promptInfo);
                break;
            case BiometricManager.BIOMETRIC_ERROR_NO_HARDWARE:
            case BiometricManager.BIOMETRIC_ERROR_HW_UNAVAILABLE:
            case BiometricManager.BIOMETRIC_ERROR_NONE_ENROLLED:
                // No biometric hardware or not enrolled - fallback to device credential
                promptInfo = new BiometricPrompt.PromptInfo.Builder()
                    .setTitle("验证身份")
                    .setSubtitle("请输入设备密码")
                    .setAllowedAuthenticators(BiometricManager.Authenticators.DEVICE_CREDENTIAL)
                    .setConfirmationRequired(false)
                    .build();
                biometricPrompt.authenticate(promptInfo);
                break;
            default:
                setResult(RESULT_CANCELED);
                finish();
        }
    }
}
