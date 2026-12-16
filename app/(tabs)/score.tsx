import { type Href, router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, HelperText, ProgressBar, Text } from 'react-native-paper';

import { useAuth } from '@/contexts/AuthContext';
import { analyzeBasket } from '@/domain/basketAnalysis';
import { supabase } from '@/lib/supabase';
import { useReceiptDraftStore } from '@/stores/receiptDraftStore';

export default function ScoreScreen() {
  const { user } = useAuth();
  const merchantName = useReceiptDraftStore((s) => s.merchantName);
  const purchaseDate = useReceiptDraftStore((s) => s.purchaseDate);
  const currency = useReceiptDraftStore((s) => s.currency);
  const totalAmount = useReceiptDraftStore((s) => s.totalAmount);
  const shop = useReceiptDraftStore((s) => s.shop);
  const items = useReceiptDraftStore((s) => s.items);
  const resetDraft = useReceiptDraftStore((s) => s.resetDraft);

  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const summary = useMemo(() => analyzeBasket(items), [items]);

  const handleSaveSnapshot = async () => {
    if (!user) {
      setError('You must be signed in to save a receipt.');
      return;
    }
    setIsSaving(true);
    setError(null);
    try {
      const { data: receiptRow, error: receiptError } = await supabase
        .from('receipts')
        .insert({
          user_id: user.id,
          shop_name: merchantName || shop?.name || 'Unknown Shop',
          location_osm_id: shop?.osmId ?? null,
          location_osm_type: shop?.osmType ?? null,
          purchased_at: purchaseDate,
          currency,
          total_amount: totalAmount,
          score_snapshot: summary,
          status: 'scored',
        })
        .select('id')
        .single();

      if (receiptError || !receiptRow) {
        setError(receiptError?.message ?? 'Failed to save receipt.');
        return;
      }

      if (items.length > 0) {
        const itemRows = items.map((item) => ({
          receipt_id: receiptRow.id,
          user_id: user.id,
          name: item.productName || item.rawName,
          barcode: item.barcode ?? null,
          unit_price: item.unitPrice ?? null,
          quantity: item.quantity,
          is_verified: item.matchSource !== 'unmatched',
          off_snapshot: {
            nutriScore: item.nutriScore ?? null,
            novaGroup: item.novaGroup ?? null,
            greenScore: item.greenScore ?? null,
            imageUrl: item.imageUrl ?? null,
            matchSource: item.matchSource,
          },
        }));

        const { error: itemsError } = await supabase.from('receipt_items').insert(itemRows);
        if (itemsError) {
          setError(itemsError.message);
          return;
        }
      }

      resetDraft();
      router.replace('/(tabs)/history' as Href);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save receipt.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Card style={styles.card}>
        <Card.Title
          title="Basket Score"
          subtitle={`${merchantName || 'Draft Basket'} • ${purchaseDate}`}
        />
        <Card.Content style={styles.content}>
          <Text variant="displaySmall" style={styles.overall}>
            {summary.overallScore !== null ? `${summary.overallScore} / 100` : 'N/A'}
          </Text>
          <Text variant="bodyMedium">
            Matched {summary.matchedItems} of {summary.totalItems} items (
            {Math.round(summary.coverageRatio * 100)}% coverage)
          </Text>
          <ProgressBar progress={summary.coverageRatio} style={styles.progress} />

          <View style={styles.badgeRow}>
            <Chip icon="nutrition">
              Nutri-Score: {summary.nutriScoreGrade?.toUpperCase() ?? 'N/A'}
            </Chip>
            <Chip icon="factory">
              NOVA Avg: {summary.novaAverage !== null ? summary.novaAverage.toFixed(1) : 'N/A'}
            </Chip>
            <Chip icon="leaf">
              Green-Score: {summary.greenScoreGrade?.toUpperCase() ?? 'N/A'}
            </Chip>
          </View>

          {error ? <HelperText type="error">{error}</HelperText> : null}
        </Card.Content>
      </Card>

      <Button
        mode="contained"
        loading={isSaving}
        disabled={isSaving || items.length === 0}
        onPress={handleSaveSnapshot}>
        Save Receipt Snapshot
      </Button>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    gap: 16,
  },
  card: {
    borderRadius: 12,
  },
  content: {
    gap: 10,
  },
  overall: {
    fontWeight: '700',
  },
  progress: {
    height: 8,
    borderRadius: 4,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 6,
  },
});
