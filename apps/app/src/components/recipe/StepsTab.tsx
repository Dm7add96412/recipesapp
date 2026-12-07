import { useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { pickText, type RecipeDetail } from '@recipes/shared';
import { useLang } from '../../lib/i18n';
import { LangBadge } from '../LangBadge';
import { StepTimer } from './StepTimer';
import { colors, fonts } from '../../theme';

export function StepsTab({ recipe }: { recipe: RecipeDetail }) {
  const { lang } = useLang();
  const [done, setDone] = useState<Set<number>>(new Set());
  const toggle = (p: number) => setDone((d) => { const n = new Set(d); if (n.has(p)) n.delete(p); else n.add(p); return n; });
  return (
    <View style={styles.list}>
      {recipe.steps.map((s, i) => {
        const text = pickText(s.text, lang);
        const isDone = done.has(s.position);
        return (
          <View key={s.position} style={[styles.step, isDone && styles.done]}>
            <Pressable onPress={() => toggle(s.position)} accessibilityRole="checkbox" accessibilityState={{ checked: isDone }} style={styles.row}>
              <Text style={styles.num}>{i + 1}.</Text>
              <View style={styles.textBox}>
                <Text style={[styles.text, isDone && styles.doneText]}>{text?.text}</Text>
                {text?.isFallback && <LangBadge lang={text.lang} />}
              </View>
            </Pressable>
            {s.timerMinutes ? <View style={styles.timer}><StepTimer minutes={s.timerMinutes} /></View> : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 14 },
  step: {},
  done: { opacity: 0.45 },
  row: { flexDirection: 'row', gap: 10 },
  num: { fontFamily: fonts.serifBold, fontSize: 22, color: colors.rule, width: 34 },
  textBox: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  text: { fontFamily: fonts.serif, fontSize: 20, lineHeight: 30, color: colors.ink },
  doneText: { textDecorationLine: 'line-through' },
  timer: { marginLeft: 44 },
});
