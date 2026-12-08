import { StyleSheet, View } from 'react-native';
import { Button, Text } from 'react-native-paper';

export default function SignInScreen() {
  return (
    <View style={styles.container}>
      <Text variant="headlineMedium" style={styles.title}>
        Sign In
      </Text>
      <Button mode="contained" onPress={() => {}}>
        Continue
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  title: {
    marginBottom: 24,
  },
});
