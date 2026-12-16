import { useQuery } from '@tanstack/react-query';
import React from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { ActivityIndicator, Card, Chip, HelperText, Text } from 'react-native-paper';

import { useAuth } from '@/contexts/AuthContext';
import type { BasketScoreSummary } from '@/domain/schemas';
import { supabase } from '@/lib/supabase';

interface ReceiptRow {
  id: string;
  shop_name: string | null;
  purchased_at: string | null;
  currency: string | null;
  total_amount: number | null;
  score_snapshot: BasketScoreSummary | null;
  created_at: string;
}

export default function HistoryScreen() {
  const { user } = useAuth();

  const { data, isLoading, isRefetching, refetch, error } = useQuery({
    queryKey: ['receipts', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data: rows, error: queryError } = await supabase
        .from('receipts')
        .select('id, shop_name, purchased_at, currency, total_amount, score_snapshot, created_at')
        .order('created_at', { ascending: false })
        .limit(50);

      if (queryError) {
        throw new Error(queryError.message);
      }
      return (rows ?? []) as ReceiptRow[];
    },
  });

  if (isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <FlatList
      data={data ?? []}
      keyExtractor={(item) => item.id}
      contentContainerStyle={styles.list}
      refreshing={isRefetching}
      onRefresh={refetch}
      ListHeaderComponent={
        error ? (
          <HelperText type="error">
            {error instanceof Error ? error.message : 'Failed to load history.'}
          </HelperText>
        ) : undefined
      }
      ListEmptyComponent={
        <View style={styles.centered}>
          <Text variant="bodyLarge">No saved receipts yet.</Text>
        </View>
      }
      renderItem={({ item }) => {
        const snapshot = item.score_snapshot;
        return (
          <Card style={styles.card}>
            <Card.Title
              title={item.shop_name || 'Unknown Shop'}
              subtitle={item.purchased_at || item.created_at.slice(0, 10)}
              right={() =>
                snapshot?.overallScore !== null && snapshot?.overallScore !== undefined ? (
                  <Chip style={styles.scoreChip}>{snapshot.overallScore}/100</Chip>
                ) : null
              }
            />
            <Card.Content style={styles.cardContent}>
              {snapshot ? (
                <View style={styles.chipRow}>
                  <Chip compact>
                    Nutri: {snapshot.nutriScoreGrade?.toUpperCase() ?? 'N/A'}
                  </Chip>
                  <Chip compact>
                    Green: {snapshot.greenScoreGrade?.toUpperCase() ?? 'N/A'}
                  </Chip>
                  <Chip compact>
                    Items: {snapshot.matchedItems}/{snapshot.totalItems}
                  </Chip>
                </View>
              ) : null}
            </Card.Content>
          </Card>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  list: {
    padding: 16,
    gap: 12,
    flexGrow: 1,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    borderRadius: 12,
  },
  cardContent: {
    paddingTop: 4,
  },
  scoreChip: {
    marginRight: 12,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
});
