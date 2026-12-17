import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useRoute } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { withDatabase } from '@nozbe/watermelondb/react';
import type { Database } from '@nozbe/watermelondb';

import type { RootStackParamList } from '../../App';
import { useRuangChat } from '../chat/useRuangChat';
import type { PesanChat } from '../chat/barisChat';

type Props = NativeStackScreenProps<RootStackParamList, 'Chat'> & {
  database: Database;
};

function ChatScreenBase({ database }: Props): React.JSX.Element {
  const route = useRoute<Props['route']>();
  const { roomId } = route.params;

  const [inputText, setInputText] = useState('');
  const flatListRef = useRef<FlatList>(null);

  const { pesan, tersambung, kirim } = useRuangChat(database, roomId);

  const handleSend = async (): Promise<void> => {
    const text = inputText.trim();
    if (!text || pesan === null) return;

    setInputText('');

    // Scroll to bottom after adding message
    setTimeout(() => {
      flatListRef.current?.scrollToEnd({ animated: true });
    }, 100);

    await kirim(text);
  };

  const renderMessage = ({ item }: { item: PesanChat }): React.JSX.Element => {
    const isOwn = item.milikSendiri;
    const time = new Date(item.waktuMs);
    const jam = time.getHours().toString().padStart(2, '0');
    const menit = time.getMinutes().toString().padStart(2, '0');
    const timeStr = `${jam}:${menit}`;

    return (
      <View style={[styles.messageRow, isOwn ? styles.ownMessageRow : styles.otherMessageRow]}>
        <View style={[styles.messageBubble, isOwn ? styles.ownBubble : styles.otherBubble]}>
          <Text
            style={[styles.messageText, isOwn ? styles.ownMessageText : styles.otherMessageText]}>
            {item.isi}
          </Text>
          <View style={styles.messageFooter}>
            <Text style={[styles.timestamp, isOwn ? styles.ownTimestamp : styles.otherTimestamp]}>
              {timeStr}
            </Text>
            {isOwn && (
              <Text style={[
                styles.statusText,
                item.keadaan === 'menunggu' ? styles.pendingStatus : styles.sentStatus,
              ]}>
                {item.keadaan === 'menunggu' ? ' mengirim...' : ' terkirim'}
              </Text>
            )}
          </View>
        </View>
      </View>
    );
  };

  if (pesan === null) {
    return (
      <View style={styles.center}>
        <Text style={styles.loadingText}>Memuat pesan...</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      {/* Socket connection status indicator */}
      {!tersambung && (
        <View style={styles.connectionBanner}>
          <Text style={styles.connectionBannerText}>
            Koneksi real-time terputus, pesan akan dikirim saat koneksi pulih
          </Text>
        </View>
      )}

      <FlatList
        ref={flatListRef}
        data={pesan}
        keyExtractor={(item) => item.id}
        renderItem={renderMessage}
        contentContainerStyle={styles.messageList}
        onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: false })}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>Belum ada pesan.</Text>
            <Text style={styles.emptySubtext}>Mulai percakapan dengan mengirim pesan.</Text>
          </View>
        }
      />

      <View style={styles.inputContainer}>
        <TextInput
          style={styles.textInput}
          value={inputText}
          onChangeText={setInputText}
          placeholder="Ketik pesan..."
          placeholderTextColor="#9ca3af"
          multiline
          maxLength={1000}
        />
        <TouchableOpacity
          style={[styles.sendButton, !inputText.trim() && styles.sendButtonDisabled]}
          onPress={handleSend}
          disabled={!inputText.trim()}
        >
          <Text style={styles.sendButtonText}>Kirim</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const enhance = withDatabase(ChatScreenBase);

export { enhance as ChatScreen };

// Styles

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f3f4f6',
  },
  connectionBanner: {
    backgroundColor: '#fef3c7',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#fcd34d',
  },
  connectionBannerText: {
    fontSize: 12,
    color: '#92400e',
    textAlign: 'center',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#6b7280',
  },
  messageList: {
    padding: 12,
    flexGrow: 1,
  },
  messageRow: {
    marginVertical: 4,
    maxWidth: '80%',
  },
  ownMessageRow: {
    alignSelf: 'flex-end',
  },
  otherMessageRow: {
    alignSelf: 'flex-start',
  },
  messageBubble: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    maxWidth: '100%',
  },
  ownBubble: {
    backgroundColor: '#2563eb',
    borderBottomRightRadius: 4,
  },
  otherBubble: {
    backgroundColor: '#fff',
    borderBottomLeftRadius: 4,
  },
  messageText: {
    fontSize: 15,
    lineHeight: 20,
  },
  ownMessageText: {
    color: '#fff',
  },
  otherMessageText: {
    color: '#111827',
  },
  messageFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  timestamp: {
    fontSize: 11,
  },
  ownTimestamp: {
    color: 'rgba(255,255,255,0.7)',
  },
  otherTimestamp: {
    color: '#9ca3af',
  },
  statusText: {
    fontSize: 11,
    marginLeft: 4,
  },
  pendingStatus: {
    color: 'rgba(255,255,255,0.5)',
    fontStyle: 'italic',
  },
  sentStatus: {
    color: 'rgba(255,255,255,0.85)',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    padding: 8,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
  },
  textInput: {
    flex: 1,
    backgroundColor: '#f9fafb',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 15,
    maxHeight: 100,
    color: '#111827',
  },
  sendButton: {
    backgroundColor: '#2563eb',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginLeft: 8,
  },
  sendButtonDisabled: {
    backgroundColor: '#9ca3af',
  },
  sendButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6b7280',
    marginBottom: 4,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#9ca3af',
    textAlign: 'center',
  },
});
