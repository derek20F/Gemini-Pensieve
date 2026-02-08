import { useState, useRef, useCallback } from "react";
import { toast } from "sonner";

// Device detection for platform-specific optimizations
const isAppleDevice = typeof navigator !== "undefined" && /iPhone|iPad|iPod/.test(navigator.userAgent);
const isIOS = typeof navigator !== "undefined" && /iPhone|iPad|iPod/.test(navigator.userAgent);
const isAndroid = typeof navigator !== "undefined" && /Android/.test(navigator.userAgent);
const isSafari = typeof navigator !== "undefined" && /^((?!chrome|android).)*safari/i.test(navigator.userAgent);

export interface MicrophonePermissionResult {
  granted: boolean;
  firstTimeGrant: boolean;
}

/**
 * Hook for handling microphone permission requests across different platforms.
 * 
 * On iOS Safari, the Permissions API may return stale 'prompt' even after permission
 * is granted, so we cache the permission state to avoid breaking the touch flow.
 */
export function useMicrophonePermission() {
  const [permissionState, setPermissionState] = useState<PermissionState | null>(null);
  
  // CRITICAL: Cache permission state to avoid iPhone Safari bugs where 
  // permissions.query() returns stale 'prompt' after permission was already granted
  const permissionGrantedRef = useRef(false);

  /**
   * Get optimal audio constraints based on device platform.
   */
  const getAudioConstraints = useCallback((): MediaTrackConstraints => {
    if (isIOS) {
      // iOS: Use high quality settings
      return {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        sampleRate: 48000,
        channelCount: 1,
      };
    } else if (isAndroid) {
      // Android: Balanced settings
      return {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        sampleRate: 48000,
        channelCount: 1,
      };
    } else {
      // Desktop: Standard settings
      return {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        sampleRate: 48000,
        channelCount: 1,
      };
    }
  }, []);

  /**
   * Request microphone permission with platform-specific handling.
   * 
   * On first request, this will trigger the permission dialog.
   * The touch event may be interrupted by the dialog on iOS Safari.
   * 
   * @returns Object with granted status and whether this was the first time grant
   */
  const requestPermission = useCallback(async (): Promise<MicrophonePermissionResult> => {
    // If we've already granted permission, skip the check (iOS Safari workaround)
    if (permissionGrantedRef.current) {
      return { granted: true, firstTimeGrant: false };
    }

    let currentPermissionState: PermissionState = "prompt";

    // Try to check permission status first (not available on all browsers)
    try {
      const permissionStatus = await navigator.permissions.query({ 
        name: "microphone" as PermissionName 
      });
      currentPermissionState = permissionStatus.state;
      setPermissionState(currentPermissionState);

      // Listen for permission changes
      permissionStatus.onchange = () => {
        setPermissionState(permissionStatus.state);
        if (permissionStatus.state === "granted") {
          permissionGrantedRef.current = true;
        }
      };
    } catch {
      // Permissions API not available, will need to try getUserMedia directly
    }

    // If permission already granted
    if (currentPermissionState === "granted") {
      permissionGrantedRef.current = true;
      return { granted: true, firstTimeGrant: false };
    }

    // If permission denied, show error and return
    if (currentPermissionState === "denied") {
      const message = isIOS
        ? "請到設定 > Safari > 麥克風，允許此網站使用麥克風"
        : isAndroid
        ? "請到瀏覽器設定中允許麥克風權限"
        : "請在瀏覽器設定中允許麥克風存取";

      toast.error("麥克風權限被拒絕", { description: message });
      return { granted: false, firstTimeGrant: false };
    }

    // Permission is in prompt state - need to request it
    // On iOS Safari, this will interrupt the touch event flow
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: getAudioConstraints() 
      });
      
      // Immediately stop the stream - this was just to get permission
      stream.getTracks().forEach((track) => track.stop());
      
      // Mark permission as granted
      permissionGrantedRef.current = true;
      setPermissionState("granted");

      // On iOS Safari, show a message indicating permission was just granted
      // and user needs to tap again
      if (isIOS || (isAppleDevice && isSafari)) {
        toast.success("麥克風權限已授予", {
          description: "請再次點擊開始語音功能",
        });
        return { granted: true, firstTimeGrant: true };
      }

      return { granted: true, firstTimeGrant: false };
    } catch (error) {
      console.error("[MicrophonePermission] Error requesting permission:", error);
      
      const errorMessage = error instanceof Error ? error.message : String(error);
      
      if (errorMessage.includes("Permission denied") || errorMessage.includes("NotAllowedError")) {
        toast.error("麥克風權限被拒絕", {
          description: "請在瀏覽器設定中允許麥克風存取",
        });
      } else {
        toast.error("無法存取麥克風", {
          description: "請確認裝置有麥克風並已正確連接",
        });
      }
      
      return { granted: false, firstTimeGrant: false };
    }
  }, [getAudioConstraints]);

  /**
   * Get a media stream with platform-optimized constraints.
   * Assumes permission has already been granted.
   */
  const getMediaStream = useCallback(async (): Promise<MediaStream | null> => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: getAudioConstraints(),
      });
      return stream;
    } catch (error) {
      console.error("[MicrophonePermission] Error getting media stream:", error);
      toast.error("無法存取麥克風", {
        description: "請確認沒有其他應用程式正在使用麥克風",
      });
      return null;
    }
  }, [getAudioConstraints]);

  /**
   * Check if permission is already granted without triggering a prompt.
   */
  const checkPermission = useCallback(async (): Promise<boolean> => {
    if (permissionGrantedRef.current) {
      return true;
    }

    try {
      const permissionStatus = await navigator.permissions.query({
        name: "microphone" as PermissionName,
      });
      setPermissionState(permissionStatus.state);
      return permissionStatus.state === "granted";
    } catch {
      // Permissions API not available
      return false;
    }
  }, []);

  return {
    permissionState,
    isPermissionGranted: permissionGrantedRef.current || permissionState === "granted",
    requestPermission,
    getMediaStream,
    getAudioConstraints,
    checkPermission,
    // Platform info
    isIOS,
    isAndroid,
    isAppleDevice,
    isSafari,
  };
}
