// Small global message queue. Call toast.success()/toast.error() from anywhere;
// <Toaster /> (mounted once in main.jsx) displays the messages.
let nextId = 1;
let items = [];
const listeners = new Set();

const publish = (next) => {
  items = next;
  listeners.forEach((listener) => listener(items));
};

const add = (type, message) => {
  if (!message) return;
  // Repeating the same message replaces the old one instead of stacking copies.
  const others = items.filter((item) => item.message !== message);
  publish([...others, { id: nextId++, type, message }].slice(-4));
};

export const toast = {
  success: (message) => add('success', message),
  error: (message) => add('error', message),
  dismiss: (id) => publish(items.filter((item) => item.id !== id)),
  subscribe: (listener) => {
    listeners.add(listener);
    listener(items);
    return () => listeners.delete(listener);
  },
};
