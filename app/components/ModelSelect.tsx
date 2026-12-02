import { FC } from "react";

import { GROQ_MODELS, isGroqModel, type GroqModel } from "../types/types";
import { Label } from "./ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui/select";

interface Props {
  model: GroqModel;
  onChange: (model: GroqModel) => void;
}

export const ModelSelect: FC<Props> = ({ model, onChange }) => {
  return (
    <div className="flex flex-col gap-1">
      <Label>Model</Label>
      <Select value={model} onValueChange={(value) => {
        if (isGroqModel(value)) onChange(value);
      }}>
        <SelectTrigger className="bg-background/90">
          <SelectValue placeholder="Select model" />
        </SelectTrigger>
        <SelectContent>
          {GROQ_MODELS.map((m) => (
            <SelectItem key={m.value} value={m.value}>
              {m.label} - {m.description}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
};
