export function learningNotifications(onChange) {
  let channel;
  try {
    channel = new BroadcastChannel('convolab-japanese-learning');
    channel.onmessage = ({ data }) => {
      if (Number.isSafeInteger(data?.revision) && data.revision >= 0) onChange(data.revision);
    };
  } catch {
    // Every request also checks IndexedDB, so notifications are only an optimization.
  }
  return (revision) => {
    try {
      channel?.postMessage({ revision });
    } catch {
      /* The committed record remains authoritative if messaging is unavailable. */
    }
  };
}
