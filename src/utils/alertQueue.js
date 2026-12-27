import { Alert } from "react-native";

// FIFO queue of { title, message, buttons }
const queue = [];
let showing = false;

const showNext = () => {
  if (showing || queue.length === 0) return;
  showing = true;

  const { title, message, buttons } = queue.shift();

  Alert.alert(
    title,
    message,
    buttons && buttons.length
      ? buttons
      : [{ text: "OK", onPress: () => {} }],
    {
      cancelable: true,
      onDismiss: () => {
        // Handle Android back-dismiss
        showing = false;
        showNext();
      },
    }
  );

  // Alert.alert's buttons have onPress. Wrap the last button's onPress so we
  // know when the user dismissed it, then flush the next.
  // Rebuild with wrapped buttons:
  // (We do this after the Alert.alert call above by mutating the last
  // button's onPress — simplest reliable approach across platforms.)
}

// Simpler, more reliable implementation: wrap buttons before showing.
const flush = () => {
  if (showing || queue.length === 0) return;
  showing = true;

  const { title, message, buttons } = queue.shift();
  const finalButtons = (
    buttons && buttons.length ? buttons : [{ text: "OK" }]
  ).map((b, i, arr) => ({
    ...b,
    onPress: () => {
      try {
        b.onPress?.();
      } finally {
        // Only advance on the last button (or any button — both are fine
        // for informational alerts). We advance on every press to avoid
        // deadlocks if a button has no onPress.
        showing = false;
        flush();
      }
    },
  }));

  Alert.alert(title, message, finalButtons, {
    cancelable: true,
    onDismiss: () => {
      // Android back-press dismiss
      if (showing) {
        showing = false;
        flush();
      }
    },
  });
};

export const queueAlert = (title, message, buttons) => {
  queue.push({ title, message, buttons });
  flush();
};

export const clearAlertQueue = () => {
  queue.length = 0;
  showing = false;
};