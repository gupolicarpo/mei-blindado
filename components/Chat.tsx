
import React, { useState, useRef, useEffect } from 'react';
import { chatWithAssistant, processDocument } from '../services/aiService';
import { Message, TransactionType, PlatformType } from '../types';

interface Props {
  onAddTransaction: (t: any) => void;
}

const Chat: React.FC<Props> = ({ onAddTransaction }) => {
  const [messages, setMessages] = useState<Message[]>([
    { 
      role: 'model', 
      parts: [{ text: "Olá! Sou o MEI Blindado. Pode me enviar fotos de suas notas fiscais, extratos de cartão ou tirar dúvidas sobre o seu limite anual. Como posso proteger seu CNPJ hoje?" }] 
    }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  const handleSend = async () => {
    if (!input.trim() || loading) return;

    const userMsg = input.trim();
    setInput('');
    setMessages(prev => [...prev, { role: 'user', parts: [{ text: userMsg }] }]);
    setLoading(true);

    try {
      const response = await chatWithAssistant(userMsg, messages);
      setMessages(prev => [...prev, { role: 'model', parts: [{ text: response || 'Desculpe, não consegui processar isso agora.' }] }]);
    } catch (e) {
      setMessages(prev => [...prev, { role: 'model', parts: [{ text: 'Erro ao conectar com o assistente.' }] }]);
    } finally {
      setLoading(false);
    }
  };

  const handleFilesUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setLoading(true);
    const fileList = Array.from(files) as File[];
    setMessages(prev => [...prev, { role: 'user', parts: [{ text: `Subindo ${fileList.length} documentos...` }] }]);

    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      const reader = new FileReader();
      
      const base64 = await new Promise<string>((resolve) => {
        reader.onload = () => resolve((reader.result as string).split(',')[1]);
        reader.readAsDataURL(file);
      });

      try {
        const result = await processDocument(base64, file.type);
        
        if (result.extracted) {
          onAddTransaction({
            date: result.extracted.date,
            amount: result.extracted.amount,
            description: result.extracted.description,
            cnpj: result.extracted.cnpj,
            type: result.extracted.type as TransactionType,
            // FIX: platform agora é repassado corretamente da extração da IA
            platform: (result.extracted.platform as PlatformType) || 'Outros',
            source: 'upload'
          });
        }

        setMessages(prev => [...prev, { 
          role: 'model', 
          parts: [{ text: `[${i+1}/${fileList.length}] Documento "${file.name}" processado!` }] 
        }]);
      } catch (err) {
        setMessages(prev => [...prev, { 
          role: 'model', 
          parts: [{ text: `Falha ao processar "${file.name}".` }] 
        }]);
      }
    }

    setLoading(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="flex flex-col h-full max-h-[600px] bg-white rounded-2xl border border-gray-200 shadow-lg overflow-hidden">
      <div className="p-4 border-b bg-gray-50 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-indigo-600 rounded-full flex items-center justify-center text-white font-bold">M</div>
          <div>
            <h3 className="font-bold text-sm text-gray-800">MEI Blindado</h3>
            <p className="text-[10px] text-green-500 font-medium">● Assistente Online</p>
          </div>
        </div>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${
              m.role === 'user' 
              ? 'bg-indigo-600 text-white rounded-tr-none' 
              : 'bg-gray-100 text-gray-800 rounded-tl-none'
            }`}>
              {m.parts[0].text.split('\n').map((line, j) => (
                <p key={j} className={line.startsWith('#') ? 'font-bold text-lg my-1' : 'mb-1'}>
                  {line}
                </p>
              ))}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="bg-gray-100 rounded-2xl rounded-tl-none px-4 py-3 flex gap-1">
              <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce"></span>
              <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce delay-75"></span>
              <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce delay-150"></span>
            </div>
          </div>
        )}
      </div>

      <div className="p-4 border-t bg-white">
        <div className="flex gap-2">
          <button 
            onClick={() => fileInputRef.current?.click()}
            className="p-2 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
            title="Subir Notas Fiscais"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </button>
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleFilesUpload} 
            accept="image/*,application/pdf" 
            className="hidden" 
            multiple
          />
          <input 
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            // FIX: era 'ENTER' (não existe na Web API), corrigido para 'Enter'
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Pergunte algo ou suba notas..."
            className="flex-1 bg-gray-100 border-none rounded-xl px-4 text-sm focus:ring-2 focus:ring-indigo-500"
          />
          <button 
            onClick={handleSend}
            disabled={!input.trim() || loading}
            className="bg-indigo-600 text-white p-2 rounded-xl disabled:opacity-50 hover:bg-indigo-700 transition-colors"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 12h14M12 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
};

export default Chat;
