import { useState } from 'react';
import { availableUnits, convertQuantity, type Quantity, type RecipeDetail, type UnitTarget, type LocalizedText, type FoodSummary } from '@recipes/shared';

export interface ScaledLine {
  position: number;
  name: LocalizedText;
  food: FoodSummary;
  display: Quantity;
  options: UnitTarget[];
  cycleUnit(): void;
  note: LocalizedText | null;
}

const sameTarget = (a: UnitTarget, b: UnitTarget) => a.unit === b.unit && (a.portionKey ?? null) === (b.portionKey ?? null);

/** Scales each line by servings / recipe.servings; the chosen display unit per line is local state. */
export function useScaledIngredients(recipe: RecipeDetail, servings: number): ScaledLine[] {
  const [chosen, setChosen] = useState<Record<number, UnitTarget>>({});
  const factor = servings / recipe.servings;
  return recipe.ingredients.map((ing) => {
    const base: Quantity = { amount: ing.amount * factor, unit: ing.unit, ...(ing.portionKey ? { portionKey: ing.portionKey } : {}) };
    const info = ing.food.conversion;
    const options = availableUnits(base, info);
    const target = chosen[ing.position];
    const display = (target && convertQuantity(base, target, info)) || base;
    return {
      position: ing.position,
      name: ing.food.name,
      food: ing.food,
      display,
      options,
      note: ing.note,
      cycleUnit() {
        if (options.length < 2) return;
        const i = options.findIndex((o) => sameTarget(o, display));
        const next = options[(i + 1) % options.length]!;
        setChosen((c) => ({ ...c, [ing.position]: next }));
      },
    };
  });
}
