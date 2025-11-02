import * as React from 'react'
import { Text, TextInput, TouchableOpacity, View } from 'react-native'
import { useSignUp } from '@clerk/clerk-expo'
import { Link, useRouter } from 'expo-router'

export default function SignUpScreen() {
  const { isLoaded, signUp, setActive } = useSignUp()
  const router = useRouter()

  const [emailAddress, setEmailAddress] = React.useState('')
  const [password, setPassword] = React.useState('')
  const [pendingVerification, setPendingVerification] = React.useState(false)
  const [code, setCode] = React.useState('')
  const [username, setUsername] = React.useState('')
  const [phoneNumber, setPhoneNumber] = React.useState('')
  const [phoneError, setPhoneError] = React.useState('')
  const [missingFields, setMissingFields] = React.useState([])
  const [showMissingFields, setShowMissingFields] = React.useState(false)

  // Handle submission of sign-up form
  const onSignUpPress = async () => {
    if (!isLoaded) return

    // Start sign-up process using email and password provided
    try {
      await signUp.create({
        emailAddress,
        password,
      })

      // Send user an email with verification code
      await signUp.prepareEmailAddressVerification({ strategy: 'email_code' })

      // Set 'pendingVerification' to true to display second form
      // and capture OTP code
      setPendingVerification(true)
    } catch (err) {
      // See https://clerk.com/docs/custom-flows/error-handling
      // for more info on error handling
      // Log richer error details so Metro/Expo doesn't only show the
      // InternalBytecode.js symbolicated placeholder.
      try {
        console.error('SignUp error:', err && err.message ? err.message : err)
        if (err && err.stack) console.error(err.stack)
        console.error('Full error object:', err)
      } catch (logErr) {
        console.error('Error logging failed:', logErr)
      }
    }
  }

  // Handle submission of verification form
  const onVerifyPress = async () => {
    if (!isLoaded) return

    try {
      // Use the code the user provided to attempt verification
      const signUpAttempt = await signUp.attemptEmailAddressVerification({
        code,
      })

      // If verification was completed, set the session to active
      // and redirect the user
      if (signUpAttempt.status === 'complete') {
        await setActive({ session: signUpAttempt.createdSessionId })
        router.replace('/')
      } else if (signUpAttempt.status === 'missing_requirements') {
        // The sign up requires additional fields (e.g., username, phone)
        // Show inputs to the user so they can complete registration.
        try {
          setMissingFields(signUpAttempt.missingFields || [])
          setShowMissingFields(true)
          console.error('SignUp missing requirements:', signUpAttempt.missingFields)
        } catch (logErr) {
          console.error('Failed to handle missing requirements:', logErr)
        }
      } else {
        // If the status is not complete and not missing requirements,
        // log the attempt for debugging.
        try {
          console.error('SignUp attempt not complete:', signUpAttempt)
        } catch (logErr) {
          console.error('Failed to log signUpAttempt:', logErr)
        }
      }
    } catch (err) {
      // See https://clerk.com/docs/custom-flows/error-handling
      // for more info on error handling
      try {
        console.error('Verify error:', err && err.message ? err.message : err)
        if (err && err.stack) console.error(err.stack)
        console.error('Full error object:', err)
      } catch (logErr) {
        console.error('Error logging failed:', logErr)
      }
    }
  }

  // Submit any missing fields (username / phoneNumber) reported by Clerk
  const onSubmitMissingFields = async () => {
    if (!isLoaded) return

    try {
      const updatePayload = {}
      if (missingFields.includes('username') && username) updatePayload.username = username

      if (missingFields.includes('phone_number') && phoneNumber) {
        // Normalize Indian local number formats to E.164 (+91XXXXXXXXXX)
        const digits = phoneNumber.replace(/\D/g, '')
        let e164 = null

        // If starts with 91 and length 12, assume country code present
        if (/^91\d{10}$/.test(digits)) {
          e164 = `+${digits}`
        } else if (/^\d{10}$/.test(digits)) {
          // Plain 10-digit local number => +91
          e164 = `+91${digits}`
        } else if (/^0\d{10}$/.test(digits)) {
          // Leading 0 then 10 digits -> drop leading 0
          e164 = `+91${digits.slice(1)}`
        } else if (/^\+?\d+$/.test(phoneNumber) && phoneNumber.startsWith('+')) {
          // If it already starts with + but not +91, keep as-is
          e164 = phoneNumber
        }

        if (!e164) {
          setPhoneError('Phone number must be a valid Indian number (10 digits).')
          console.error('Phone validation failed for input:', phoneNumber)
          return
        }

        updatePayload.phoneNumber = e164
      }

      // If nothing to update, warn and return
      if (Object.keys(updatePayload).length === 0) {
        console.error('No missing fields filled yet')
        return
      }

      // Update the sign up with the missing fields
      await signUp.update(updatePayload)

      // After updating, try verification again with the same code
      const signUpAttempt = await signUp.attemptEmailAddressVerification({ code })
      if (signUpAttempt.status === 'complete') {
        await setActive({ session: signUpAttempt.createdSessionId })
        router.replace('/')
      } else {
        console.error('After updating missing fields, attempt status:', signUpAttempt.status)
      }
    } catch (err) {
      try {
        console.error('Error submitting missing fields:', err && err.message ? err.message : err)
        if (err && err.stack) console.error(err.stack)
      } catch (logErr) {
        console.error('Error logging failed:', logErr)
      }
    }
  }

  if (pendingVerification) {
    return (
      <>
        <Text>Verify your email</Text>
        <TextInput
          value={code}
          placeholder="Enter your verification code"
          onChangeText={(code) => setCode(code)}
        />
        <TouchableOpacity onPress={onVerifyPress}>
          <Text>Verify</Text>
        </TouchableOpacity>

        {showMissingFields && (
          <View style={{ marginTop: 12 }}>
            <Text>Additional information required</Text>
            {missingFields.includes('username') && (
              <TextInput
                value={username}
                placeholder="Choose a username"
                onChangeText={(t) => setUsername(t)}
                style={{ marginVertical: 6 }}
              />
            )}

            {missingFields.includes('phone_number') && (
              <TextInput
                value={phoneNumber}
                placeholder="Enter phone number"
                onChangeText={(t) => setPhoneNumber(t)}
                style={{ marginVertical: 6 }}
              />
            )}
            {phoneError ? <Text style={{ color: 'red' }}>{phoneError}</Text> : null}

            <TouchableOpacity onPress={onSubmitMissingFields}>
              <Text>Submit additional info</Text>
            </TouchableOpacity>
          </View>
        )}
      </>
    )
  }

  return (
    <View>
      <>
        <Text>Sign up</Text>
        <TextInput
          autoCapitalize="none"
          value={emailAddress}
          placeholder="Enter email"
          onChangeText={(email) => setEmailAddress(email)}
        />
        <TextInput
          value={password}
          placeholder="Enter password"
          secureTextEntry={true}
          onChangeText={(password) => setPassword(password)}
        />
        <TouchableOpacity onPress={onSignUpPress}>
          <Text>Continue</Text>
        </TouchableOpacity>
        <View style={{ display: 'flex', flexDirection: 'row', gap: 3 }}>
          <Text>Already have an account?</Text>
          <Link href="/sign-in">
            <Text>Sign in</Text>
          </Link>
        </View>
      </>
    </View>
  )
}