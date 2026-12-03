import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import Anthropic from '@anthropic-ai/sdk';

/**
 * 넛지 AI 서버 엔드포인트 (POST /api/ai)
 * - API 키는 서버(Node) 쪽에서만 읽어요. 브라우저에는 절대 노출되지 않아요.
 * - 자격 증명이 없으면 503을 돌려주고, 프론트엔드는 내장 분석 엔진으로 답해요.
 */
function nudgeAI(): Plugin {
  let client: Anthropic | null = null;
  const getClient = () => (client ??= new Anthropic());
  return {
    name: 'nudge-ai',
    configureServer(server) {
      server.middlewares.use('/api/ai', async (req, res) => {
        if (req.method !== 'POST') { res.statusCode = 405; return res.end(); }
        let body = '';
        for await (const chunk of req) body += chunk;
        const send = (status: number, data: unknown) => {
          res.statusCode = status;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify(data));
        };
        try {
          const { system, messages, effort } = JSON.parse(body) as {
            system: string; messages: Anthropic.Beta.BetaMessageParam[]; effort?: 'low' | 'medium' | 'high';
          };
          const response = await getClient().beta.messages.create({
            model: 'claude-opus-5-5',
            max_tokens: 16000,
            system,
            messages,
            output_config: { effort: effort ?? 'low' },
            betas: ['server-side-fallback-2026-07-01'],
            fallbacks: 'default',
          } as Anthropic.Beta.MessageCreateParamsNonStreaming);
          if (response.stop_reason === 'refusal') return send(200, { text: '이 요청에는 답하기 어려워요. 질문을 조금 바꿔서 다시 물어봐 주세요.', refusal: true });
          const text = response.content.filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === 'text').map((b) => b.text).join('\n');
          send(200, { text, model: response.model });
        } catch (error) {
          if (error instanceof Anthropic.AuthenticationError) return send(503, { error: 'no_credentials' });
          if (error instanceof Anthropic.RateLimitError) return send(429, { error: 'rate_limited' });
          if (error instanceof Anthropic.APIError) return send(502, { error: `api_error_${error.status}` });
          // 자격 증명이 아예 없을 때 SDK가 던지는 오류 등
          return send(503, { error: 'unavailable', detail: (error as Error).message });
        }
      });
    },
  };
}

export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  plugins: [react(), nudgeAI()],
  server: { port: 5180 },
});
