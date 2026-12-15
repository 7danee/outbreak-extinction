export interface PromptData {
  key: string;
  label: string;
}

/** Bottom-center interaction prompt ("[E] to loot"), replacing GTA help text. */
export function PromptHud({ prompt }: { prompt: PromptData | null }) {
  if (!prompt) return null;
  return (
    <div className="prompt-hud">
      <kbd className="prompt-hud__key">{prompt.key}</kbd>
      <span className="prompt-hud__label">{prompt.label}</span>
    </div>
  );
}
