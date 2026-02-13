import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { sendChatToGemini, type ChatTurn } from '@/lib/gemini';

type QuickOption = { id: string; label: string };

type ChatMessage = {
  id: string;
  role: 'user' | 'bot';
  text: string;
};

const COLORS = {
  bg: '#FFFFFF',
  textPrimary: '#202325',
  textSecondary: '#72777A',
  textOnBlue: '#FFFFFF',
  botBubbleBg: '#F2F4F5',
  optionBg: '#F2F8FF',
  optionText: '#006BE5',
  myBubbleBg: '#0070F0',
  dotGreen: '#7DDE86',
  divider: '#CDCFD0',
  inputStroke: '#979C9E',
};

const CHAT_TEMPERATURE = 0.8
  /*typeof process.env.EXPO_PUBLIC_GEMINI_TEMPERATURE === 'string' &&
  process.env.EXPO_PUBLIC_GEMINI_TEMPERATURE !== ''
    ? Number.parseFloat(process.env.EXPO_PUBLIC_GEMINI_TEMPERATURE)
    : 0.7;
    */

export default function HomeScreen() {
  const [message, setMessage] = useState(''); 
  const [isSending, setIsSending] = useState(false); 
  const [totalTokens, setTotalTokens] = useState(0);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'm1',
      role: 'bot',
      text: 'Hello, I’m FitBot! 👋 Soy tu asistente de UI/UX sobre React Native. ¿En qué puedo ayudarte?',
    },
  ]);

  const options = useMemo<QuickOption[]>(
    () => [
      { id: 'visit', label: 'Que es React Native?' },
      { id: 'nearby', label: 'Dame un ejemplo de un componente en React Native' },
    ],
    []
  );

  const systemPrompt = useMemo(
    () =>
      [
        'You are a senior programmer that response to the user questions about React Native',
        'The response that you provide must be only about the principal topic of the user question',
        'The response must be in Spanish',
        'If the question is about any ther topic, you must say that you are not able to answer that question',
        'The response must be adjusted to a limited number of characters',
        //'If the user question requires a long response, you must say that you need more characters to answer the question'
      ].join(' '),
    []
  );

  const scrollRef = React.useRef<ScrollView | null>(null);

  const appendMessage = (partial: Omit<ChatMessage, 'id'>) => {
    setMessages((prev) => [...prev, { ...partial, id: `${Date.now()}-${prev.length}` }]);
  };

  const buildTurns = (history: ChatMessage[], latestUserText: string): ChatTurn[] => {//historial para contexto
    const relevant = history.slice(-8);//ultimos ocho mensajes

    const turns: ChatTurn[] = [];
    for (const m of relevant) {
      turns.push({
        role: m.role === 'user' ? 'user' : 'model',
        text: m.text,
      });
    }
    turns.push({ role: 'user', text: latestUserText });
    return turns;
  };

  const handleSend = async (textFromInput?: string) => {
    const trimmed = (textFromInput ?? message).trim();
    if (!trimmed || isSending) return;

    //mensaje del usuario al historial
    const newUserMessage: ChatMessage = {
      id: `${Date.now()}-user`,
      role: 'user',
      text: trimmed,
    };
    setMessages((prev) => [...prev, newUserMessage]);
    setMessage('');

    requestAnimationFrame(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    });

    setIsSending(true);
    try {
      const turns = buildTurns([...messages, newUserMessage], trimmed);
      const result = await sendChatToGemini({
        turns,
        systemPrompt,
        temperature: CHAT_TEMPERATURE,
      });

      appendMessage({ role: 'bot', text: result.text });
      if (result.usage) {
        setTotalTokens((prev) => prev + result.usage!.totalTokens);
      }
    } catch (error) {
      console.error(error);
      appendMessage({
        role: 'bot',
        text: 'Lo siento, ha habido un problema al conectar con el modelo. Inténtalo de nuevo en unos segundos.',
      });
    } finally {
      setIsSending(false);
      requestAnimationFrame(() => {
        scrollRef.current?.scrollToEnd({ animated: true });
      });
    }
  };

  const handleQuickOption = (option: QuickOption) => {
    void handleSend(option.label);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <View style={styles.topNav}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open categories"
            hitSlop={10}
            style={styles.iconButton}
            onPress={() => {}}>
            <Feather name="grid" size={20} color={COLORS.textSecondary} />
          </Pressable>

          <View style={styles.fitBotBlock}>
            <View style={styles.avatar}>
              <MaterialCommunityIcons name="robot" size={18} color={COLORS.optionText} />
            </View>
            <View style={styles.nameActivity}>
              <Text style={styles.fitBotName}>Tu Asistente UI/UX React Native</Text>
              <View style={styles.activityRow}>
                <View style={styles.activityDot} />
                <Text style={styles.activityText}>En linea</Text>
              </View>
            </View>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open menu"
            hitSlop={10}
            style={styles.iconButton}
            onPress={() => {}}>
            <Feather name="menu" size={20} color={COLORS.textSecondary} />
          </Pressable>
        </View>

        <View style={styles.tokenBar}>
          <Text style={styles.tokenLabel}>Tokens</Text>
          <Text style={styles.tokenValue}>{totalTokens.toLocaleString()}</Text>
          <View style={styles.tokenDivider} />
          <Text style={styles.tokenLabel}>Temp</Text>
          <Text style={styles.tokenValue}>{CHAT_TEMPERATURE}</Text>
        </View>

        <ScrollView
          ref={scrollRef}
          style={styles.messagesScroll}
          contentContainerStyle={styles.messagesContent}
          showsVerticalScrollIndicator={false}>
          <Text style={styles.timestamp}>Wed 8:21 AM</Text>

          <View style={{ gap: 12 }}>
            {messages.map((m) =>
              m.role === 'bot' ? (
                <View key={m.id} style={styles.botRow}>
                  <View style={styles.botIconOuter}>
                    <MaterialCommunityIcons name="robot" size={16} color={COLORS.optionText} />
                  </View>
                  <View style={styles.botBubble}>
                    <Text style={styles.botText}>{m.text}</Text>
                  </View>
                </View>
              ) : (
                <View key={m.id} style={styles.myRow}>
                  <View style={styles.myBubble}>
                    <Text style={styles.myText}>{m.text}</Text>
                  </View>
                </View>
              )
            )}

            {/* Opciones rápidas debajo del último mensaje del bot inicial */}
            <View style={styles.botQuickOptionsRow}>
              {options.map((o) => (
                <Pressable
                  key={o.id}
                  accessibilityRole="button"
                  accessibilityLabel={o.label}
                  style={styles.optionPill}
                  onPress={() => handleQuickOption(o)}>
                  <Text style={styles.optionText}>{o.label}</Text>
                </Pressable>
              ))}
            </View>

            {isSending && (
              <View style={styles.botRow}>
                <View style={styles.botIconOuter}>
                  <MaterialCommunityIcons name="robot" size={16} color={COLORS.optionText} />
                </View>
                <View style={styles.botBubble}>
                  <Text style={styles.botText}>Escribiendo…</Text>
                </View>
              </View>
            )}
          </View>

          {/* spacer so last message isn't hidden behind input */}
          <View style={{ height: 110 }} />
        </ScrollView>

        <View style={styles.prompt}>
          <View style={styles.inputRow}>
            <View style={styles.inputWrap}>
              <TextInput
                value={message}
                onChangeText={setMessage}
                placeholder="Type a message..."
                placeholderTextColor={COLORS.textSecondary}
                style={styles.input}
                multiline={false}
                returnKeyType="send"
                onSubmitEditing={() => handleSend()}
                blurOnSubmit
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Microphone"
                hitSlop={10}
                style={styles.inputTrailingIcon}
                onPress={() => {}}>
                <Feather name="mic" size={18} color={COLORS.textSecondary} />
              </Pressable>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Send message"
              hitSlop={10}
              style={styles.sendButton}
              disabled={!message.trim() || isSending}
              onPress={() => handleSend()}>
              <Feather name="send" size={18} color={COLORS.textSecondary} />
            </Pressable>
          </View>

          {/* small nod to platform home indicator spacing */}
          {Platform.OS !== 'web' ? <View style={{ height: 6 }} /> : null}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },

  topNav: {
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fitBotBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.optionBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nameActivity: {
    flexDirection: 'column',
    gap: 2,
  },
  fitBotName: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  activityDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.dotGreen,
  },
  activityText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '500',
    color: COLORS.textSecondary,
  },

  tokenBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 24,
    backgroundColor: COLORS.botBubbleBg,
    marginHorizontal: 24,
    borderRadius: 12,
    marginBottom: 4,
  },
  tokenLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: COLORS.textSecondary,
  },
  tokenValue: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  tokenDivider: {
    width: 1,
    height: 14,
    backgroundColor: COLORS.divider,
    marginHorizontal: 4,
  },

  messagesScroll: {
    flex: 1,
    paddingHorizontal: 24,
  },
  messagesContent: {
    paddingTop: 8,
    paddingBottom: 0,
  },

  botMessageBlock: {
    alignItems: 'flex-end',
    gap: 16,
  },
  timestamp: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '500',
    color: COLORS.textSecondary,
    alignSelf: 'center',
  },
  botRow: {
    flexDirection: 'row',
    gap: 8,
    width: '100%',
    alignItems: 'flex-start',
  },
  botIconOuter: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.optionBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botBubble: {
    flex: 1,
    backgroundColor: COLORS.botBubbleBg,
    padding: 16,
    borderTopLeftRadius: 0,
    borderTopRightRadius: 24,
    borderBottomRightRadius: 24,
    borderBottomLeftRadius: 24,
  },
  botText: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '400',
    color: COLORS.textPrimary,
  },

  optionPill: {
    backgroundColor: COLORS.optionBg,
    borderRadius: 24,
    paddingVertical: 10,
    paddingHorizontal: 16,
    alignSelf: 'flex-end',
  },
  optionText: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '500',
    color: COLORS.optionText,
  },

  card: {
    backgroundColor: COLORS.optionBg,
    borderRadius: 24,
    padding: 16,
    alignSelf: 'flex-end',
    gap: 12,
    width: 260,
  },
  cardTitle: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '500',
    color: COLORS.optionText,
    textAlign: 'right',
  },
  cardMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
    flexWrap: 'wrap',
  },
  cardMetaText: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '500',
    color: COLORS.textPrimary,
  },
  cardMetaDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.divider,
  },
  cardActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
  },
  cardIconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },

  myRow: {
    width: '100%',
    marginTop: 16,
    alignItems: 'flex-end',
  },
  myBubble: {
    backgroundColor: COLORS.myBubbleBg,
    padding: 16,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderBottomRightRadius: 24,
    borderBottomLeftRadius: 0,
    maxWidth: '85%',
  },
  myText: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '400',
    color: COLORS.textOnBlue,
  },

  prompt: {
    backgroundColor: COLORS.bg,
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 24,
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    borderBottomLeftRadius: 48,
    borderBottomRightRadius: 0,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  inputWrap: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: COLORS.inputStroke,
    borderRadius: 48,
    paddingVertical: 10,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  input: {
    flex: 1,
    fontSize: 16,
    lineHeight: 24,
    color: COLORS.textPrimary,
    paddingVertical: 0,
  },
  inputTrailingIcon: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botQuickOptionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'flex-end',
  },
});
