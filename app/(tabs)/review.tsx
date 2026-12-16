import { CameraView, useCameraPermissions } from 'expo-camera';
import { type Href, router } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import {
  Button,
  Card,
  Chip,
  Dialog,
  HelperText,
  IconButton,
  Portal,
  Text,
  TextInput,
} from 'react-native-paper';

import { useReceiptDraftStore } from '@/stores/receiptDraftStore';

export default function ReviewScreen() {
  const merchantName = useReceiptDraftStore((s) => s.merchantName);
  const purchaseDate = useReceiptDraftStore((s) => s.purchaseDate);
  const currency = useReceiptDraftStore((s) => s.currency);
  const items = useReceiptDraftStore((s) => s.items);

  const setMerchantName = useReceiptDraftStore((s) => s.setMerchantName);
  const setPurchaseDate = useReceiptDraftStore((s) => s.setPurchaseDate);
  const setCurrency = useReceiptDraftStore((s) => s.setCurrency);
  const addItem = useReceiptDraftStore((s) => s.addItem);
  const updateItem = useReceiptDraftStore((s) => s.updateItem);
  const removeItem = useReceiptDraftStore((s) => s.removeItem);

  const [newItemName, setNewItemName] = useState('');
  const [newItemPrice, setNewItemPrice] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scanningItemId, setScanningItemId] = useState<string | null>(null);
  const [permission, requestPermission] = useCameraPermissions();

  const handleAddItem = () => {
    const trimmed = newItemName.trim();
    if (!trimmed) return;
    const parsedPrice = Number.parseFloat(newItemPrice.replace(',', '.'));
    const unitPrice = Number.isFinite(parsedPrice) && parsedPrice >= 0 ? parsedPrice : undefined;

    addItem({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      rawName: trimmed,
      quantity: 1,
      unitPrice,
      totalPrice: unitPrice,
      matchSource: 'unmatched',
      isProduce: false,
    });
    setNewItemName('');
    setNewItemPrice('');
  };

  const openBarcodeScanner = async (itemId: string) => {
    if (!permission?.granted) {
      const res = await requestPermission();
      if (!res.granted) return;
    }
    setScanningItemId(itemId);
    setScannerOpen(true);
  };

  const handleBarcodeScanned = ({ data }: { data: string }) => {
    if (!scanningItemId) return;
    updateItem(scanningItemId, {
      barcode: data,
      matchSource: 'open_food_facts',
    });
    setScannerOpen(false);
    setScanningItemId(null);
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Card style={styles.card}>
        <Card.Title title="Receipt Details" />
        <Card.Content style={styles.detailsContent}>
          <TextInput
            label="Shop / Merchant"
            value={merchantName}
            onChangeText={setMerchantName}
            mode="outlined"
          />
          <View style={styles.row}>
            <TextInput
              label="Date (YYYY-MM-DD)"
              value={purchaseDate}
              onChangeText={setPurchaseDate}
              mode="outlined"
              style={styles.flex1}
            />
            <TextInput
              label="Currency"
              value={currency}
              onChangeText={(val) => setCurrency(val.toUpperCase())}
              mode="outlined"
              style={styles.currencyInput}
              maxLength={3}
            />
          </View>
        </Card.Content>
      </Card>

      <Card style={styles.card}>
        <Card.Title title={`Items (${items.length})`} />
        <Card.Content style={styles.itemsContent}>
          {items.length === 0 ? (
            <HelperText type="info">
              No items yet. Scan a receipt or add items below.
            </HelperText>
          ) : null}

          {items.map((item) => (
            <View key={item.id} style={styles.itemRow}>
              <View style={styles.itemMain}>
                <Text variant="titleSmall">{item.productName || item.rawName}</Text>
                <View style={styles.chipRow}>
                  <Chip compact>{item.matchSource}</Chip>
                  {item.barcode ? <Chip compact>{item.barcode}</Chip> : null}
                  {item.unitPrice !== undefined ? (
                    <Text variant="bodySmall">
                      {item.unitPrice.toFixed(2)} {currency}
                    </Text>
                  ) : null}
                </View>
              </View>
              <IconButton
                icon="barcode-scan"
                size={20}
                onPress={() => openBarcodeScanner(item.id)}
              />
              <IconButton
                icon="delete-outline"
                size={20}
                onPress={() => removeItem(item.id)}
              />
            </View>
          ))}

          <View style={styles.addRow}>
            <TextInput
              label="Add item"
              value={newItemName}
              onChangeText={setNewItemName}
              mode="outlined"
              style={styles.flex1}
            />
            <TextInput
              label="Price"
              value={newItemPrice}
              onChangeText={setNewItemPrice}
              keyboardType="decimal-pad"
              mode="outlined"
              style={styles.priceInput}
            />
            <Button mode="contained-tonal" onPress={handleAddItem} style={styles.addBtn}>
              Add
            </Button>
          </View>
        </Card.Content>
      </Card>

      <Button
        mode="contained"
        disabled={items.length === 0}
        onPress={() => router.push('/(tabs)/score' as Href)}>
        Calculate Basket Score
      </Button>

      <Portal>
        <Dialog visible={scannerOpen} onDismiss={() => setScannerOpen(false)}>
          <Dialog.Title>Scan Product Barcode</Dialog.Title>
          <Dialog.Content>
            <View style={styles.scannerBox}>
              <CameraView
                style={StyleSheet.absoluteFill}
                facing="back"
                onBarcodeScanned={handleBarcodeScanned}
              />
            </View>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setScannerOpen(false)}>Cancel</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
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
  detailsContent: {
    gap: 12,
  },
  row: {
    flexDirection: 'row',
    gap: 10,
  },
  flex1: {
    flex: 1,
  },
  currencyInput: {
    width: 96,
  },
  itemsContent: {
    gap: 10,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e5e7eb',
    paddingVertical: 6,
  },
  itemMain: {
    flex: 1,
    gap: 4,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  priceInput: {
    width: 88,
  },
  addBtn: {
    marginTop: 4,
  },
  scannerBox: {
    height: 240,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#000',
  },
});
