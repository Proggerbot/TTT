import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { authAPI } from '../src/utils/api';
import { useAuthStore } from '../src/store/authStore';

const CODE_LENGTH = 6;
const RESEND_COOLDOWN = 60; // seconds

export default function VerifyScreen() {
  const router = useRouter();
  const { user, checkAuth } = useAuthStore();
  
  const [verifyType, setVerifyType] = useState<'email' | 'phone' | null>(null);
  const [code, setCode] = useState<string[]>(new Array(CODE_LENGTH).fill(''));
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [codeSent, setCodeSent] = useState(false);
  const [devCode, setDevCode] = useState<string | null>(null);
  const [resendTimer, setResendTimer] = useState(0);
  const [expiresIn, setExpiresIn] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [verified, setVerified] = useState(false);
  
  const inputRefs = useRef<(TextInput | null)[]>([]);

  // Countdown timer for resend
  useEffect(() => {
    if (resendTimer > 0) {
      const timer = setTimeout(() => setResendTimer(resendTimer - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendTimer]);

  // Countdown timer for code expiry
  useEffect(() => {
    if (expiresIn > 0) {
      const timer = setTimeout(() => setExpiresIn(expiresIn - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [expiresIn]);

  const handleSendCode = async (type: 'email' | 'phone') => {
    setError(null);
    setSending(true);
    setVerifyType(type);
    
    try {
      const response = await authAPI.sendVerificationCode({ type });
      setCodeSent(true);
      setDevCode(response.data.dev_code || null);
      setResendTimer(RESEND_COOLDOWN);
      setExpiresIn(response.data.expires_in || 300);
      setCode(new Array(CODE_LENGTH).fill(''));
      
      // Focus first input
      setTimeout(() => inputRefs.current[0]?.focus(), 100);
    } catch (err: any) {
      const msg = err.response?.data?.detail || 'Ошибка отправки кода';
      setError(msg);
      Alert.alert('Ошибка', msg);
    } finally {
      setSending(false);
    }
  };

  const handleResend = () => {
    if (resendTimer > 0 || !verifyType) return;
    handleSendCode(verifyType);
  };

  const handleCodeChange = (text: string, index: number) => {
    if (text.length > 1) {
      // Handle paste
      const chars = text.replace(/[^0-9]/g, '').split('').slice(0, CODE_LENGTH);
      const newCode = [...code];
      chars.forEach((char, i) => {
        if (index + i < CODE_LENGTH) {
          newCode[index + i] = char;
        }
      });
      setCode(newCode);
      const nextIndex = Math.min(index + chars.length, CODE_LENGTH - 1);
      inputRefs.current[nextIndex]?.focus();
      
      // Auto-submit if all filled
      if (newCode.every(c => c !== '')) {
        handleVerify(newCode.join(''));
      }
      return;
    }
    
    const digit = text.replace(/[^0-9]/g, '');
    const newCode = [...code];
    newCode[index] = digit;
    setCode(newCode);
    
    if (digit && index < CODE_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
    
    // Auto-submit if all filled
    if (newCode.every(c => c !== '')) {
      handleVerify(newCode.join(''));
    }
  };

  const handleKeyPress = (key: string, index: number) => {
    if (key === 'Backspace' && !code[index] && index > 0) {
      const newCode = [...code];
      newCode[index - 1] = '';
      setCode(newCode);
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleVerify = async (codeStr?: string) => {
    const verificationCode = codeStr || code.join('');
    if (verificationCode.length !== CODE_LENGTH || !verifyType) return;
    
    Keyboard.dismiss();
    setError(null);
    setLoading(true);
    
    try {
      await authAPI.verifyCode({
        code: verificationCode,
        type: verifyType,
      });
      
      setVerified(true);
      
      // Refresh user data
      await checkAuth();
      
      setTimeout(() => {
        router.back();
      }, 2000);
    } catch (err: any) {
      const msg = err.response?.data?.detail || 'Неверный код';
      setError(msg);
      setCode(new Array(CODE_LENGTH).fill(''));
      inputRefs.current[0]?.focus();
    } finally {
      setLoading(false);
    }
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const emailVerified = user?.email_verified;
  const phoneVerified = user?.phone_verified;
  const hasPhone = !!user?.phone;

  if (verified) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.successContainer}>
          <View style={styles.successIcon}>
            <Ionicons name="checkmark-circle" size={80} color="#10B981" />
          </View>
          <Text style={styles.successTitle}>
            {verifyType === 'email' ? 'Email подтверждён!' : 'Телефон подтверждён!'}
          </Text>
          <Text style={styles.successText}>
            Перенаправляем обратно...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'} 
        style={styles.keyboardView}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#1F2937" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Подтверждение</Text>
          <View style={styles.headerSpacer} />
        </View>

        {!codeSent ? (
          /* Step 1: Choose verification method */
          <View style={styles.content}>
            <View style={styles.iconContainer}>
              <Ionicons name="shield-checkmark" size={64} color="#4F46E5" />
            </View>
            
            <Text style={styles.title}>Подтвердите аккаунт</Text>
            <Text style={styles.subtitle}>
              Выберите способ подтверждения. Мы отправим 6-значный код.
            </Text>

            {/* Email option */}
            <TouchableOpacity
              style={[
                styles.methodCard,
                emailVerified && styles.methodCardVerified,
              ]}
              onPress={() => !emailVerified && handleSendCode('email')}
              disabled={emailVerified || sending}
              activeOpacity={0.7}
            >
              <View style={styles.methodIcon}>
                <Ionicons 
                  name={emailVerified ? 'checkmark-circle' : 'mail'} 
                  size={28} 
                  color={emailVerified ? '#10B981' : '#4F46E5'} 
                />
              </View>
              <View style={styles.methodInfo}>
                <Text style={styles.methodTitle}>Email</Text>
                <Text style={styles.methodTarget}>{user?.email || 'Не указан'}</Text>
                {emailVerified && (
                  <Text style={styles.verifiedLabel}>Подтверждён</Text>
                )}
              </View>
              {!emailVerified && (
                <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
              )}
              {sending && verifyType === 'email' && (
                <ActivityIndicator size="small" color="#4F46E5" />
              )}
            </TouchableOpacity>

            {/* Phone option */}
            <TouchableOpacity
              style={[
                styles.methodCard,
                phoneVerified && styles.methodCardVerified,
                !hasPhone && styles.methodCardDisabled,
              ]}
              onPress={() => {
                if (!hasPhone) {
                  Alert.alert('Номер не указан', 'Добавьте номер телефона в настройках профиля', [
                    { text: 'Отмена', style: 'cancel' },
                    { text: 'Настройки', onPress: () => router.push('/profile/settings') },
                  ]);
                  return;
                }
                if (!phoneVerified) handleSendCode('phone');
              }}
              disabled={phoneVerified || sending}
              activeOpacity={0.7}
            >
              <View style={styles.methodIcon}>
                <Ionicons 
                  name={phoneVerified ? 'checkmark-circle' : 'phone-portrait'} 
                  size={28} 
                  color={phoneVerified ? '#10B981' : !hasPhone ? '#D1D5DB' : '#4F46E5'} 
                />
              </View>
              <View style={styles.methodInfo}>
                <Text style={[styles.methodTitle, !hasPhone && styles.textDisabled]}>
                  SMS
                </Text>
                <Text style={[styles.methodTarget, !hasPhone && styles.textDisabled]}>
                  {user?.phone || 'Номер не указан'}
                </Text>
                {phoneVerified && (
                  <Text style={styles.verifiedLabel}>Подтверждён</Text>
                )}
                {!hasPhone && (
                  <Text style={styles.addPhoneHint}>Добавьте номер в профиле</Text>
                )}
              </View>
              {!phoneVerified && hasPhone && (
                <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
              )}
              {sending && verifyType === 'phone' && (
                <ActivityIndicator size="small" color="#4F46E5" />
              )}
            </TouchableOpacity>

            {emailVerified && phoneVerified && (
              <View style={styles.allVerifiedBanner}>
                <Ionicons name="checkmark-done-circle" size={24} color="#10B981" />
                <Text style={styles.allVerifiedText}>Все способы подтверждены!</Text>
              </View>
            )}
          </View>
        ) : (
          /* Step 2: Enter code */
          <View style={styles.content}>
            <View style={styles.iconContainer}>
              <Ionicons 
                name={verifyType === 'email' ? 'mail-open' : 'chatbubble-ellipses'} 
                size={64} 
                color="#4F46E5" 
              />
            </View>
            
            <Text style={styles.title}>Введите код</Text>
            <Text style={styles.subtitle}>
              Код отправлен на{' '}
              <Text style={styles.targetHighlight}>
                {verifyType === 'email' ? user?.email : user?.phone}
              </Text>
            </Text>

            {/* Dev code display */}
            {devCode && (
              <View style={styles.devCodeBanner}>
                <Ionicons name="bug" size={16} color="#F59E0B" />
                <Text style={styles.devCodeText}>
                  DEV: Код для ввода: <Text style={styles.devCodeValue}>{devCode}</Text>
                </Text>
              </View>
            )}

            {/* Code Input */}
            <View style={styles.codeContainer}>
              {code.map((digit, index) => (
                <TextInput
                  key={index}
                  ref={ref => { inputRefs.current[index] = ref; }}
                  style={[
                    styles.codeInput,
                    digit && styles.codeInputFilled,
                    error && styles.codeInputError,
                  ]}
                  value={digit}
                  onChangeText={(text) => handleCodeChange(text, index)}
                  onKeyPress={({ nativeEvent }) => handleKeyPress(nativeEvent.key, index)}
                  keyboardType="number-pad"
                  maxLength={index === 0 ? CODE_LENGTH : 1}
                  selectTextOnFocus
                  autoFocus={index === 0}
                />
              ))}
            </View>

            {error && (
              <Text style={styles.errorText}>{error}</Text>
            )}

            {/* Timer */}
            {expiresIn > 0 && (
              <Text style={styles.expiryText}>
                Код действителен: {formatTime(expiresIn)}
              </Text>
            )}

            {/* Verify Button */}
            <TouchableOpacity
              style={[styles.verifyButton, loading && styles.buttonDisabled]}
              onPress={() => handleVerify()}
              disabled={loading || code.some(c => !c)}
            >
              {loading ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <Text style={styles.verifyButtonText}>Подтвердить</Text>
              )}
            </TouchableOpacity>

            {/* Resend */}
            <View style={styles.resendRow}>
              <Text style={styles.resendLabel}>Не пришёл код?</Text>
              {resendTimer > 0 ? (
                <Text style={styles.resendTimer}>
                  Повторить через {resendTimer} сек
                </Text>
              ) : (
                <TouchableOpacity onPress={handleResend}>
                  <Text style={styles.resendButton}>Отправить снова</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Back to method selection */}
            <TouchableOpacity
              style={styles.changeMethodButton}
              onPress={() => {
                setCodeSent(false);
                setCode(new Array(CODE_LENGTH).fill(''));
                setDevCode(null);
                setError(null);
              }}
            >
              <Ionicons name="arrow-back" size={16} color="#6B7280" />
              <Text style={styles.changeMethodText}>Другой способ</Text>
            </TouchableOpacity>
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  keyboardView: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
  },
  headerSpacer: {
    width: 44,
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 16,
  },
  iconContainer: {
    alignItems: 'center',
    marginBottom: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1F2937',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 15,
    color: '#6B7280',
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 22,
  },
  targetHighlight: {
    fontWeight: '600',
    color: '#4F46E5',
  },
  // Method Cards
  methodCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 16,
    marginTop: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  methodCardVerified: {
    borderWidth: 2,
    borderColor: '#10B981',
    opacity: 0.8,
  },
  methodCardDisabled: {
    opacity: 0.6,
  },
  methodIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  methodInfo: {
    flex: 1,
    marginLeft: 14,
  },
  methodTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
  },
  methodTarget: {
    fontSize: 13,
    color: '#6B7280',
    marginTop: 2,
  },
  verifiedLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#10B981',
    marginTop: 4,
  },
  addPhoneHint: {
    fontSize: 12,
    color: '#F59E0B',
    fontStyle: 'italic',
    marginTop: 4,
  },
  textDisabled: {
    color: '#D1D5DB',
  },
  allVerifiedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ECFDF5',
    borderRadius: 12,
    padding: 16,
    marginTop: 24,
    gap: 8,
  },
  allVerifiedText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#10B981',
  },
  // Dev Code Banner
  devCodeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    borderRadius: 12,
    padding: 12,
    marginTop: 16,
    gap: 8,
  },
  devCodeText: {
    fontSize: 13,
    color: '#92400E',
  },
  devCodeValue: {
    fontWeight: '700',
    fontSize: 16,
    letterSpacing: 2,
  },
  // Code Input
  codeContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
    marginTop: 32,
  },
  codeInput: {
    width: 48,
    height: 56,
    borderRadius: 12,
    backgroundColor: '#FFF',
    borderWidth: 2,
    borderColor: '#E5E7EB',
    textAlign: 'center',
    fontSize: 24,
    fontWeight: '700',
    color: '#1F2937',
  },
  codeInputFilled: {
    borderColor: '#4F46E5',
    backgroundColor: '#EEF2FF',
  },
  codeInputError: {
    borderColor: '#EF4444',
    backgroundColor: '#FEF2F2',
  },
  errorText: {
    fontSize: 14,
    color: '#EF4444',
    textAlign: 'center',
    marginTop: 12,
  },
  expiryText: {
    fontSize: 13,
    color: '#6B7280',
    textAlign: 'center',
    marginTop: 12,
  },
  // Verify Button
  verifyButton: {
    backgroundColor: '#4F46E5',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 32,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  verifyButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
  },
  // Resend
  resendRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 24,
    gap: 8,
  },
  resendLabel: {
    fontSize: 14,
    color: '#6B7280',
  },
  resendTimer: {
    fontSize: 14,
    color: '#9CA3AF',
  },
  resendButton: {
    fontSize: 14,
    fontWeight: '600',
    color: '#4F46E5',
  },
  // Change Method
  changeMethodButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
    gap: 6,
  },
  changeMethodText: {
    fontSize: 14,
    color: '#6B7280',
  },
  // Success
  successContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  successIcon: {
    marginBottom: 24,
  },
  successTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1F2937',
  },
  successText: {
    fontSize: 14,
    color: '#6B7280',
    marginTop: 8,
  },
});
