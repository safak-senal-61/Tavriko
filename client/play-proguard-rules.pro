# Tavriko — R8/ProGuard uygulama kuralları (Android, release)
#
# Bu dosya expo-build-properties tarafından prebuild sırasında
# android/app/proguard-rules.pro dosyasına eklenir; doğrudan Gradle tarafından
# okunmaz. Kütüphanelerin kendi consumer kuralları önce uygulanır, buradakiler
# yalnızca eksik kalan reflection/JNI noktalarını kapatır.
#
# Kural eklemeden önce: R8 açıkken çökme görülürse önce `adb logcat` içindeki
# "ClassNotFoundException" / "NoSuchMethodError" satırındaki sınıfı arayın; kör
# `-keep class **` eklemek DEX kazanımını sıfırlar.

# ---------------------------------------------------------------- genel
-keepattributes *Annotation*, Signature, InnerClasses, EnclosingMethod, MethodParameters
-renamesourcefileattribute SourceFile

# ------------------------------------------------- React Native / Hermes
# JS↔native köprüsü isimle erişir; obfuscation köprüyü kırar.
-keep class com.facebook.react.bridge.** { *; }
-keep class com.facebook.react.turbomodule.** { *; }
-keep class com.facebook.hermes.unicode.** { *; }
-keep class com.facebook.jni.** { *; }
-keep @com.facebook.react.module.annotations.ReactModule class *
-keep @com.facebook.proguard.annotations.DoNotStrip class *
-keepclassmembers class * {
    @com.facebook.proguard.annotations.DoNotStrip *;
    @com.facebook.react.bridge.ReactMethod <methods>;
}
-dontwarn com.facebook.react.**

# ------------------------------------------------------------ Expo modülleri
# ExpoModulesCore modülleri modül sınıflarını ve JS'e açılan metotlarını
# isimle çözer; obfuscation bu eşleşmeyi bozar.
-keep class expo.modules.** { *; }
-dontwarn expo.modules.**

# ------------------------------------------------------- Skia (JNI + shader)
-keep class com.shopify.reactnative.skia.** { *; }
-dontwarn com.shopify.reactnative.skia.**

# ------------------------------------------------------- Reanimated/Worklets
-keep class com.swmansion.reanimated.** { *; }
-keep class com.swmansion.worklets.** { *; }

# --------------------------------------------------------------- Safe area
-keep class com.th3rdwave.safeareacontext.** { *; }

# ------------------------------------------------------------- Lottie
-keep class com.airbnb.lottie.** { *; }
-dontwarn com.airbnb.lottie.**

# ------------------------------------------------------- Sentry (izleme)
-keep class io.sentry.** { *; }
-dontwarn io.sentry.**

# -------------------------------------------- Google Mobile Ads / Play Billing
# AdMob ve Faturalandırma SDK'ları reflection ve servis keşfi kullanır.
-keep class com.google.android.gms.ads.** { *; }
-keep class com.google.android.gms.internal.ads.** { *; }
-keep class com.android.billingclient.** { *; }
-dontwarn com.google.android.gms.**
-dontwarn com.android.billingclient.**

# ---------------------------------------------------------------- Ağ katmanı
# OkHttp/Okio isteğe bağlı platform sınıflarına referans verir.
-dontwarn okhttp3.**
-dontwarn okio.**
-dontwarn org.conscrypt.**
-dontwarn org.bouncycastle.**
-dontwarn org.openjsse.**
