import type { FC } from "react";
import { languages } from "../lib/languages";

import { Label } from "./ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui/select";

interface Props {
  language: string;
  onChange: (language: string) => void;
  label?: string;
  disabled?: boolean;
}

export const LanguageSelect: FC<Props> = ({
  language,
  onChange,
  label,
  disabled = false,
}) => {
  return (
    <div className="flex flex-col gap-1">
      {label && <Label>{label}</Label>}
      <Select value={language} onValueChange={onChange} disabled={disabled}>
        <SelectTrigger className="bg-background/90">
          <SelectValue placeholder="Select language" />
        </SelectTrigger>
        <SelectContent>
          {["Natural Language", ...languages].map((lang) => (
            <SelectItem key={lang} value={lang}>
              {lang}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
};
