// src/screens/HomeScreen.js
import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, ActivityIndicator, Alert,
  KeyboardAvoidingView, Platform, Image
} from 'react-native';
import { getVideoInfo } from '../services/api';

export default function HomeScreen({ navigation }) {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleLoad() {
    const trimmed = url.trim();
    if (!trimmed) return;

    setLoading(true);
    try {
      const info = await getVideoInfo(trimmed);
      navigation.navigate('Player', { info });
    } catch (err) {
      Alert.alert(
        'Không tìm thấy video',
        err.response?.data?.error || 'Vui lòng kiểm tra lại đường dẫn YouTube.',
        [{ text: 'OK' }]
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.hero}>
        <View style={styles.logoBox}>
          <Text style={styles.logoText}>VI</Text>
        </View>
        <Text style={styles.title}>YouTube Tiếng Việt</Text>
        <Text style={styles.subtitle}>Xem video YouTube với phụ đề tiếng Việt thời gian thực</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>Dán link YouTube</Text>
        <TextInput
          style={styles.input}
          value={url}
          onChangeText={setUrl}
          placeholder="https://youtube.com/watch?v=..."
          placeholderTextColor="#9ca3af"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          returnKeyType="go"
          onSubmitEditing={handleLoad}
        />
        <TouchableOpacity
          style={[styles.btn, loading && styles.btnDisabled]}
          onPress={handleLoad}
          disabled={loading || !url.trim()}
          activeOpacity={0.8}
        >
          {loading
            ? <ActivityIndicator color="#fff" size="small" />
            : <Text style={styles.btnText}>Xem với phụ đề →</Text>
          }
        </TouchableOpacity>
      </View>

      <View style={styles.tips}>
        <Text style={styles.tipTitle}>Lưu ý</Text>
        <Text style={styles.tipItem}>• Hoạt động tốt nhất với video có phụ đề tiếng Anh sẵn có</Text>
        <Text style={styles.tipItem}>• Video không có phụ đề sẽ được chuyển văn bản bằng AI</Text>
        <Text style={styles.tipItem}>• Phụ đề được dịch sang tiếng Việt theo thời gian thực</Text>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0f0f0f', padding: 20 },
  hero: { alignItems: 'center', marginTop: 60, marginBottom: 36 },
  logoBox: {
    width: 64, height: 64, borderRadius: 16,
    backgroundColor: '#ef4444',
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 16,
  },
  logoText: { color: '#fff', fontSize: 22, fontWeight: '700' },
  title: { fontSize: 24, fontWeight: '700', color: '#fff', marginBottom: 8 },
  subtitle: { fontSize: 14, color: '#9ca3af', textAlign: 'center', lineHeight: 20 },
  card: {
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    padding: 20,
    borderWidth: 0.5,
    borderColor: '#2d2d2d',
    marginBottom: 24,
  },
  label: { fontSize: 13, color: '#9ca3af', marginBottom: 8, fontWeight: '500' },
  input: {
    backgroundColor: '#0f0f0f',
    borderRadius: 10,
    padding: 14,
    fontSize: 14,
    color: '#fff',
    borderWidth: 0.5,
    borderColor: '#3d3d3d',
    marginBottom: 14,
  },
  btn: {
    backgroundColor: '#ef4444',
    borderRadius: 10,
    padding: 16,
    alignItems: 'center',
  },
  btnDisabled: { opacity: 0.5 },
  btnText: { color: '#fff', fontSize: 15, fontWeight: '600' },
  tips: { gap: 6 },
  tipTitle: { color: '#6b7280', fontSize: 12, fontWeight: '600', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 },
  tipItem: { color: '#6b7280', fontSize: 13, lineHeight: 20 },
});
