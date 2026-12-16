import { Alert, Platform, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import * as AppleAuthentication from 'expo-apple-authentication'
import {
  GoogleSignin,
  statusCodes,
} from '@react-native-google-signin/google-signin'
import { Button, Divider } from 'react-native-paper'
import { EmailAuthForm } from '../../components/auth/EmailAuthForm'
import { supabase } from '../../lib/supabase'

// Configure once (e.g. at module level or in _layout.tsx)
GoogleSignin.configure({
  webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
  iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
})

export default function SignInScreen() {
  const router = useRouter()

  async function handleEmailSignIn(email: string, password: string) {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })
    if (error) Alert.alert('Sign-in failed', error.message)
  }

  async function handleAppleSignIn() {
    try {
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      })
      if (!credential.identityToken) {
        Alert.alert('Apple Sign-In failed', 'No identity token returned.')
        return
      }
      const { error } = await supabase.auth.signInWithIdToken({
        provider: 'apple',
        token: credential.identityToken,
      })
      if (error) Alert.alert('Sign-in failed', error.message)
    } catch (e: any) {
      if (e.code === 'ERR_REQUEST_CANCELED') return
      Alert.alert('Apple Sign-In error', e.message)
    }
  }

  async function handleGoogleSignIn() {
    try {
      await GoogleSignin.hasPlayServices()
      const response = await GoogleSignin.signIn()
      const idToken = response.data?.idToken
      if (!idToken) {
        Alert.alert('Google Sign-In failed', 'No ID token returned.')
        return
      }
      const { error } = await supabase.auth.signInWithIdToken({
        provider: 'google',
        token: idToken,
      })
      if (error) Alert.alert('Sign-in failed', error.message)
    } catch (e: any) {
      if (e.code === statusCodes.SIGN_IN_CANCELLED) return
      Alert.alert('Google Sign-In error', e.message)
    }
  }

  return (
    <View style={styles.container}>
      <EmailAuthForm
        title="Sign In"
        submitLabel="Sign In with Email"
        onSubmit={handleEmailSignIn}
      />

      <Divider style={styles.divider} />

      {Platform.OS === 'ios' && (
        <AppleAuthentication.AppleAuthenticationButton
          buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
          buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
          cornerRadius={8}
          style={styles.appleButton}
          onPress={handleAppleSignIn}
        />
      )}

      <Button
        mode="outlined"
        onPress={handleGoogleSignIn}
        style={styles.button}
      >
        Sign In with Google
      </Button>

      <Button
        mode="text"
        onPress={() => router.push('/(auth)/sign-up')}
        style={styles.linkButton}
      >
        Don&apos;t have an account? Sign Up
      </Button>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: 24 },
  button: { marginTop: 8 },
  divider: { marginVertical: 20 },
  appleButton: { width: '100%', height: 48, marginBottom: 12 },
  linkButton: { marginTop: 16 },
})
