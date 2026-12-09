import { View, Text, Pressable, StyleSheet } from 'react-native';
import { pickText, type RecipeDetail } from '@recipes/shared';
import { useScaledIngredients } from '../../hooks/useScaledIngredients';
import { useLang } from '../../lib/i18n';
import { formatQuantity } from '../../lib/quantity';
import { LangBadge } from '../LangBadge';
import { ArrowLeftRight } from 'lucide-react-native';
import { Icon } from '@/components/ui/icon';
import { colors, fonts } from '../../theme';

export function IngredientsTab({ recipe, servings }: { recipe: RecipeDetail; servings: number }) {
  const { lang } = useLang();
  const lines = useScaledIngredients(recipe, servings);
  return (
    <View style={styles.list}>
      {lines.map((l) => {
        const name = pickText(l.name, lang);
        const note = pickText(l.note, lang);
        return (
          <View key={l.position} style={styles.row}>
            <View style={styles.amountBox}>
              {l.options.length > 1 ? (
                // Tapping switches the unit (dl → g → …); shown as a small pill so it reads as a control.
                <Pressable onPress={l.cycleUnit} accessibilityRole="button"
                  className="bg-muted border-border web:hover:bg-accent flex-row items-center gap-1 self-start rounded-md border px-1.5">
                  <Text style={styles.amount}>{formatQuantity(l.display, l.food.conversion, lang)}</Text>
                  <Icon as={ArrowLeftRight} size={12} className="text-muted-foreground" />
                </Pressable>
              ) : (
                <Text style={styles.amount}>{formatQuantity(l.display, l.food.conversion, lang)}</Text>
              )}
            </View>
            <View style={styles.nameBox}>
              <Text style={styles.name}>{name?.text}{name?.isFallback ? ' ' : ''}</Text>
              {name?.isFallback && <LangBadge lang={name.lang} />}
              {note && <Text style={styles.note}>, {note.text}</Text>}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.line, borderStyle: 'dotted' },
  amountBox: { width: 110 },
  amount: { fontFamily: fonts.serifBold, fontSize: 17, color: colors.ink },
  nameBox: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  name: { fontFamily: fonts.serif, fontSize: 17, color: colors.ink },
  note: { fontFamily: fonts.serif, fontSize: 15, color: colors.inkSoft, fontStyle: 'italic' },
});
