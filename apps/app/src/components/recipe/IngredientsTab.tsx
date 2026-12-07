import { View, Text, Pressable, StyleSheet } from 'react-native';
import { pickText, type RecipeDetail } from '@recipes/shared';
import { useScaledIngredients } from '../../hooks/useScaledIngredients';
import { useLang } from '../../lib/i18n';
import { formatQuantity } from '../../lib/quantity';
import { LangBadge } from '../LangBadge';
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
            <Pressable onPress={l.cycleUnit} disabled={l.options.length < 2} accessibilityRole="button" style={styles.amountBox}>
              <Text style={[styles.amount, l.options.length > 1 && styles.amountTappable]}>{formatQuantity(l.display, l.food.conversion, lang)}</Text>
            </Pressable>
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
  row: { flexDirection: 'row', alignItems: 'baseline', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.line, borderStyle: 'dotted' },
  amountBox: { width: 110 },
  amount: { fontFamily: fonts.serifBold, fontSize: 17, color: colors.ink },
  amountTappable: { textDecorationLine: 'underline', textDecorationStyle: 'dotted', textDecorationColor: colors.inkSoft } as never,
  nameBox: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  name: { fontFamily: fonts.serif, fontSize: 17, color: colors.ink },
  note: { fontFamily: fonts.serif, fontSize: 15, color: colors.inkSoft, fontStyle: 'italic' },
});
