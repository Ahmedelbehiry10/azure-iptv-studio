#!/bin/bash
# bash mobile/android/sound.sh WORK_FOLDER OUTPUT_FOLDER : makes the decoders of Dolby and DTS sound for the player, and of the MPEG sound of live channels, which many televisions cannot read by themselves.
# The decoder that is called mp3 reads all three layers of MPEG sound; most channels send the second.
# FFmpeg is built with these decoders only and without its GPL parts, so it stands under the LGPL 2.1.
set -euo pipefail
WORK=$1; mkdir -p "$WORK" "$2"; OUT=$(cd "$2" && pwd); MEDIA=1.11.2; FFMPEG=n6.0.1; NDK=26.1.10909125
git clone -q --depth 1 -b $MEDIA https://github.com/androidx/media.git "$WORK/media"
HERE=$WORK/media/libraries/decoder_ffmpeg/src/main
git clone -q --depth 1 -b $FFMPEG https://github.com/FFmpeg/FFmpeg.git "$HERE/jni/ffmpeg"
[ -d "$ANDROID_HOME/ndk/$NDK" ] || (yes || true) | "$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" "ndk;$NDK" > /dev/null
(cd "$HERE/jni" && bash ./build_ffmpeg.sh "$HERE" "$ANDROID_HOME/ndk/$NDK" linux-x86_64 23 ac3 eac3 dca truehd mlp mp3 aac > "$WORK/ffmpeg.txt" 2>&1) || { tail -40 "$WORK/ffmpeg.txt"; exit 1; }
grep -q 'License: LGPL' "$WORK/ffmpeg.txt"
# Phones with memory pages of 16 KB open only libraries that are laid out for them.
echo 'target_link_options(ffmpegJNI PRIVATE "-Wl,-z,max-page-size=16384")' >> "$HERE/jni/CMakeLists.txt"
(cd "$WORK/media" && ./gradlew --no-daemon -q :lib-decoder-ffmpeg:assembleRelease)
find "$WORK/media/libraries/decoder_ffmpeg" -name '*release.aar' -exec cp {} "$OUT/decoder-ffmpeg.aar" \;
unzip -l "$OUT/decoder-ffmpeg.aar" | grep '\.so'
