import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { type Href, router } from 'expo-router';
import React, { useState } from 'react';
import { Image, ScrollView, StyleSheet, View } from 'react-native';
import { ActivityIndicator, Button, Card, HelperText, Text } from 'react-native-paper';

import type { ExtractedReceipt } from '@/domain/schemas';
import { supabase } from '@/lib/supabase';
import { useReceiptDraftStore } from '@/stores/receiptDraftStore';

export default function UploadScreen() {
  const imageUri = useReceiptDraftStore((s) => s.imageUri);
  const setImageUri = useReceiptDraftStore((s) => s.setImageUri);
  const loadFromExtractedReceipt = useReceiptDraftStore((s) => s.loadFromExtractedReceipt);

  const [isExtracting, setIsExtracting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handlePickImage = async (source: 'camera' | 'library') => {
    setError(null);

    if (source === 'camera') {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        setError('Camera permission is required to scan a receipt.');
        return;
      }
    } else {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setError('Photo library permission is required to select a receipt.');
        return;
      }
    }

    const result =
      source === 'camera'
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.9 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 });

    if (result.canceled || !result.assets?.[0]) {
      return;
    }

    const manipulated = await ImageManipulator.manipulateAsync(
      result.assets[0].uri,
      [{ resize: { width: 1600 } }],
      { compress: 0.82, format: ImageManipulator.SaveFormat.JPEG, base64: true },
    );

    setImageUri(manipulated.uri);

    if (manipulated.base64) {
      await extractReceipt(manipulated.base64);
    }
  };

  const extractReceipt = async (base64: string) => {
    setIsExtracting(true);
    setError(null);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) {
        setError('You must be signed in to extract a receipt.');
        return;
      }

      const response = await fetch('/api/extract-receipt', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType: 'image/jpeg',
        }),
      });

      const payload = (await response.json()) as {
        receipt?: ExtractedReceipt;
        error?: string;
      };

      if (!response.ok || !payload.receipt) {
        setError(payload.error || 'Receipt extraction failed.');
        return;
      }

      loadFromExtractedReceipt(payload.receipt);
      router.push('/(tabs)/review' as Href);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to extract receipt.');
    } finally {
      setIsExtracting(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Card style={styles.card}>
        <Card.Title title="Scan Receipt" subtitle="Capture or upload a grocery receipt" />
        <Card.Content>
          <Text variant="bodyMedium" style={styles.description}>
            We resize your photo on-device and extract line items via Open Food Facts / Open
            Prices so you can review and score your basket.
          </Text>

          {imageUri ? (
            <Image source={{ uri: imageUri }} style={styles.preview} resizeMode="contain" />
          ) : null}

          {isExtracting ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator size="small" />
              <Text variant="bodyMedium">Extracting receipt items...</Text>
            </View>
          ) : null}

          {error ? <HelperText type="error">{error}</HelperText> : null}
        </Card.Content>
        <Card.Actions style={styles.actions}>
          <Button
            mode="contained"
            icon="camera"
            disabled={isExtracting}
            onPress={() => handlePickImage('camera')}>
            Take Photo
          </Button>
          <Button
            mode="outlined"
            icon="image"
            disabled={isExtracting}
            onPress={() => handlePickImage('library')}>
            Choose Photo
          </Button>
        </Card.Actions>
      </Card>

      <Button mode="text" onPress={() => router.push('/(tabs)/review' as Href)}>
        Enter items manually in Review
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
  description: {
    marginBottom: 12,
  },
  preview: {
    width: '100%',
    height: 260,
    borderRadius: 8,
    marginBottom: 12,
    backgroundColor: '#f3f4f6',
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginVertical: 8,
  },
  actions: {
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
});
