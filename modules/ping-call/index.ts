import { requireNativeModule } from 'expo';

// Keeps the mic (and camera) live while PING is in the background or the screen is locked during a call.
// Android silences both for background apps unless a foreground service is running, shown as "Ongoing call".
const native = requireNativeModule<{ start(title: string, video: boolean): void; stop(): void }>('PingCall');

export const startCallService = (title: string, video: boolean) => native.start(title, video);
export const stopCallService = () => native.stop();
