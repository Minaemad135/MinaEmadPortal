export default function SpeechBubble({ message, align = "left" }) {
  if (!message) return null;
  return (
    <div
      className={`pet-bubble pet-bubble--${align}`}
      dir="auto"
      role="status"
      aria-live="polite"
    >
      {message}
    </div>
  );
}
