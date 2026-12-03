import { Textarea } from "./ui/textarea";

interface Props {
  text: string;
  editable?: boolean;
  onChange?: (value: string) => void;
  maxLength?: number;
}

export const TextBlock: React.FC<Props> = ({
  text,
  editable = false,
  onChange = () => {},
  maxLength = 12000,
}) => {
  return (
    <div className="flex-1 overflow-hidden rounded-2xl border border-border/60 bg-background/80 shadow-sm">
      <div className="flex items-center border-b border-border/60 bg-muted/40 px-3 py-2">
        <div className="flex gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-red-500/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-yellow-500/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-green-500/70" />
        </div>
      </div>
      <Textarea
        className="h-[300px] min-h-0 resize-none border-0 bg-transparent p-4 font-mono text-sm leading-relaxed shadow-none focus:border-0 focus:ring-0"
        value={text}
        maxLength={maxLength}
        onChange={(e) => onChange(e.target.value)}
        readOnly={!editable}
        placeholder={editable ? "Describe your code in plain English..." : ""}
      />
      {editable && (
        <div className="border-t border-border/60 bg-muted/20 px-3 py-1.5 text-right text-[10px] text-muted-foreground">
          {text.length.toLocaleString()} / {maxLength.toLocaleString()} characters
        </div>
      )}
    </div>
  );
};
