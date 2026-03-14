import { useEffect } from 'react';

export function useScreenAwake(id = 'lk-meeting') {
  useEffect(() => {
    try {
      const ka = require('expo-keep-awake');
      ka.activateKeepAwakeAsync(id).catch(() => {});
      return () => {
        try {
          ka.deactivateKeepAwake(id);
        } catch {
          /* */
        }
      };
    } catch {
      return undefined;
    }
  }, [id]);
}
