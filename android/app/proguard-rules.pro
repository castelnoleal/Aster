# Release keep rules. Libraries bring their own; add one here only when a release
# check shows that shrinking breaks something, and say what broke.

# libVisionCamera.so finds these enums by name (JOrientation, JPixelFormat) and
# VisionCamera ships no rule for them. Renamed, the camera crashes on first use.
# Found by scripts/release/scan_bundle.py.
-keep class com.mrousavy.camera.core.types.Orientation { *; }
-keep class com.mrousavy.camera.core.types.PixelFormat { *; }
