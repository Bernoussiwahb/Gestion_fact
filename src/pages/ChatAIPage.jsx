// ============================================
// src/pages/ChatAIPage.jsx
// Assistant IA conversationnel (chatbot Claude)
// ============================================
import React, { useState, useRef, useEffect } from 'react';
import {
  Box, Card, CardContent, TextField, Button, Typography,
  Avatar, CircularProgress, Chip, IconButton, Divider
} from '@mui/material';
import { Send, SmartToy, Person, Refresh } from '@mui/icons-material';
import { chatAssistant } from '../services/claudeService';
import { useFactures } from '../hooks/useFactures';
import { useClients } from '../hooks/useClients';

const SUGGESTIONS = [
  'Combien de factures sont en attente ?',
  'Quel est le montant total encaissé ?',
  'Comment créer une nouvelle facture ?',
  'Affiche les clients les plus actifs',
  'Comment valider une facture ?',
];

const ChatAIPage = () => {
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: 'Bonjour ! Je suis FactureBot, votre assistant IA. Je peux vous aider à gérer vos factures, analyser vos données, ou répondre à vos questions. Comment puis-je vous aider ?',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);
  const { stats } = useFactures();
  const { clients } = useClients();

  // Scroll vers le bas à chaque nouveau message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const envoyer = async (texte = null) => {
    const msg = texte || input.trim();
    if (!msg || loading) return;

    const newMessages = [...messages, { role: 'user', content: msg }];
    setMessages(newMessages);
    setInput('');
    setLoading(true);

    try {
      // On n'envoie pas le message initial (assistant) dans l'historique API
      const apiMessages = newMessages
        .filter((m, i) => !(i === 0 && m.role === 'assistant'))
        .map((m) => ({ role: m.role, content: m.content }));

      const response = await chatAssistant(apiMessages, {
        totalFactures: stats.totalFactures,
        totalEncaisse: stats.totalEncaisse,
        facturesEnAttente: stats.enAttente,
        totalClients: clients.length,
      });

      setMessages((prev) => [...prev, { role: 'assistant', content: response }]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: err.message || "Désolé, je n'ai pas pu traiter votre demande. Vérifiez votre connexion et votre clé API Claude.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const reinitialiser = () => {
    setMessages([{
      role: 'assistant',
      content: 'Conversation réinitialisée. Comment puis-je vous aider ?',
    }]);
  };

  return (
    <Box sx={{ height: 'calc(100vh - 140px)', display: 'flex', flexDirection: 'column' }}>
      {/* En-tête */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Avatar sx={{ bgcolor: 'secondary.main', width: 36, height: 36 }}>
            <SmartToy fontSize="small" />
          </Avatar>
          <Box>
            <Typography variant="h6" fontWeight={700}>FactureBot</Typography>
            <Typography variant="caption" color="text.secondary">
              Propulsé par Claude (Anthropic)
            </Typography>
          </Box>
          <Chip label="En ligne" color="success" size="small" sx={{ ml: 1 }} />
        </Box>
        <IconButton onClick={reinitialiser} size="small">
          <Refresh />
        </IconButton>
      </Box>

      {/* Zone de messages */}
      <Card sx={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <Box sx={{ flex: 1, overflowY: 'auto', p: 2 }}>
          {messages.map((msg, index) => (
            <Box
              key={index}
              sx={{
                display: 'flex',
                justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start',
                mb: 2,
                gap: 1,
              }}
            >
              {msg.role === 'assistant' && (
                <Avatar sx={{ bgcolor: 'secondary.main', width: 32, height: 32, flexShrink: 0 }}>
                  <SmartToy sx={{ fontSize: 16 }} />
                </Avatar>
              )}

              <Box
                sx={{
                  maxWidth: '75%',
                  p: 1.5,
                  borderRadius: 2,
                  bgcolor: msg.role === 'user' ? 'primary.main' : 'grey.100',
                  color: msg.role === 'user' ? 'white' : 'text.primary',
                  borderBottomRightRadius: msg.role === 'user' ? 4 : 12,
                  borderBottomLeftRadius: msg.role === 'assistant' ? 4 : 12,
                }}
              >
                <Typography variant="body2" sx={{ lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>
                  {msg.content}
                </Typography>
              </Box>

              {msg.role === 'user' && (
                <Avatar sx={{ bgcolor: 'primary.light', width: 32, height: 32, flexShrink: 0 }}>
                  <Person sx={{ fontSize: 16 }} />
                </Avatar>
              )}
            </Box>
          ))}

          {loading && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, ml: 5 }}>
              <CircularProgress size={16} color="secondary" />
              <Typography variant="caption" color="text.secondary">
                FactureBot réfléchit...
              </Typography>
            </Box>
          )}
          <div ref={messagesEndRef} />
        </Box>

        {/* Suggestions */}
        {messages.length <= 2 && (
          <Box sx={{ px: 2, pb: 1 }}>
            <Typography variant="caption" color="text.secondary" gutterBottom display="block">
              Suggestions :
            </Typography>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
              {SUGGESTIONS.map((s) => (
                <Chip
                  key={s}
                  label={s}
                  size="small"
                  variant="outlined"
                  onClick={() => envoyer(s)}
                  sx={{ cursor: 'pointer', fontSize: 11 }}
                />
              ))}
            </Box>
          </Box>
        )}

        <Divider />

        {/* Zone de saisie */}
        <Box sx={{ p: 2, display: 'flex', gap: 1 }}>
          <TextField
            fullWidth
            size="small"
            placeholder="Posez votre question..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && envoyer()}
            multiline
            maxRows={3}
            disabled={loading}
          />
          <Button
            variant="contained"
            onClick={() => envoyer()}
            disabled={!input.trim() || loading}
            sx={{ minWidth: 44, px: 1.5 }}
          >
            <Send fontSize="small" />
          </Button>
        </Box>
      </Card>
    </Box>
  );
};

export default ChatAIPage;
