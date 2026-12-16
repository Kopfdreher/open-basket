import React, { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { Button, Card, Dialog, HelperText, Portal, Text } from 'react-native-paper';

import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';

export default function ProfileScreen() {
  const { user, signOut } = useAuth();
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDeleteAccount = async () => {
    setIsDeleting(true);
    setError(null);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) {
        setError('You must be signed in to delete your account.');
        return;
      }

      const response = await fetch('/api/delete-account', {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        const payload = (await response.json()) as { error?: string };
        setError(payload.error || 'Failed to delete account.');
        return;
      }

      setConfirmDeleteOpen(false);
      await signOut();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete account.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Card style={styles.card}>
        <Card.Title title="Account" subtitle={user?.email ?? 'Signed in'} />
        <Card.Content style={styles.content}>
          <Text variant="bodyMedium">User ID: {user?.id ?? 'N/A'}</Text>
          {error ? <HelperText type="error">{error}</HelperText> : null}
        </Card.Content>
        <Card.Actions style={styles.actions}>
          <Button mode="outlined" onPress={() => signOut()}>
            Sign Out
          </Button>
          <Button
            mode="contained"
            buttonColor="#dc2626"
            onPress={() => setConfirmDeleteOpen(true)}>
            Delete Account
          </Button>
        </Card.Actions>
      </Card>

      <Portal>
        <Dialog visible={confirmDeleteOpen} onDismiss={() => setConfirmDeleteOpen(false)}>
          <Dialog.Title>Delete Account</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">
              This will permanently delete your account, saved receipts, and receipt images.
              This action cannot be undone.
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button disabled={isDeleting} onPress={() => setConfirmDeleteOpen(false)}>
              Cancel
            </Button>
            <Button
              loading={isDeleting}
              disabled={isDeleting}
              textColor="#dc2626"
              onPress={handleDeleteAccount}>
              Delete Permanently
            </Button>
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
  content: {
    gap: 8,
  },
  actions: {
    justifyContent: 'flex-end',
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
});
