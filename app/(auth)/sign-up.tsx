import { Alert, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { Button } from 'react-native-paper'
import { EmailAuthForm } from '../../components/auth/EmailAuthForm'
import { supabase } from '../../lib/supabase'

export default function SignUpScreen() {
  const router = useRouter()

  async function handleSignUp(email: string, password: string) {
    const { data, error } = await supabase.auth.signUp({ email, password })
    if (error) {
      Alert.alert('Sign-up failed', error.message)
      return
    }
    if (!data.session) {
      Alert.alert('Check your email', 'Confirm your email address to sign in.')
      router.replace('/(auth)/sign-in')
    }
  }

  return (
    <View style={styles.container}>
      <EmailAuthForm
        title="Create Account"
        submitLabel="Sign Up"
        onSubmit={handleSignUp}
      />

      <Button
        mode="text"
        onPress={() => router.back()}
        style={styles.linkButton}
      >
        Already have an account? Sign In
      </Button>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: 24 },
  linkButton: { marginTop: 16 },
})
