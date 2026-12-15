//+------------------------------------------------------------------+
//| Kunanga Terminal — ligação automática da conta MT5               |
//|                                                                  |
//| Envia para o Kunanga Terminal cada posição que fecha nesta conta |
//| (ativo, direção, lote, preços, stop inicial e final, resultado). |
//| Não abre, não fecha e não altera nenhuma operação: só lê.        |
//|                                                                  |
//| Instalação                                                       |
//|  1. MetaEditor → abre este ficheiro → Compilar (F7).             |
//|  2. MT5 → Ferramentas → Opções → Expert Advisors → marca         |
//|     "Permitir WebRequest para os URL listados" e acrescenta      |
//|     https://dbvkbhdsfqelgreuvnbg.supabase.co                      |
//|  3. Arrasta o EA para um gráfico qualquer, cola o código de      |
//|     ligação gerado no terminal e ativa o Algo Trading.           |
//|  O MT5 tem de estar aberto para enviar; o que fechar enquanto    |
//|  estiver desligado é enviado da próxima vez que abrir.           |
//+------------------------------------------------------------------+
#property copyright   "Kunanga Terminal"
#property version     "1.10"
#property description "Envia as operações fechadas desta conta para o Kunanga Terminal. Só lê: não opera."

input string CodigoLigacao = "";   // Código de ligação (gerado no Kunanga Terminal)
input int    DiasHistorico = 30;   // Na primeira vez, enviar os últimos N dias

#define KT_URL      "https://dbvkbhdsfqelgreuvnbg.supabase.co/functions/v1/conta"
#define KT_LOTE     200            // posições por pedido
#define KT_INTERVALO 300           // segundos entre envios de rotina
#define KT_VERSAO   "mt5-1.10"

string   g_marca;                   // variável global com o fecho mais recente já enviado
bool     g_pendente   = true;
datetime g_ultimoEnvio = 0;
bool     g_avisouUrl  = false;
string   g_estado     = "a iniciar";
string   g_avisoIgnoradas = "";

//+------------------------------------------------------------------+
int OnInit()
  {
   string codigo = Codigo();
   if(StringLen(codigo) != 67 || StringSubstr(codigo, 0, 3) != "kt_")
     {
      Alert("Kunanga Terminal: cola nos parâmetros do EA o código de ligação gerado no terminal (começa por kt_).");
      return(INIT_PARAMETERS_INCORRECT);
     }
   g_marca = "KT_" + IntegerToString(AccountInfoInteger(ACCOUNT_LOGIN)) + "_" + StringSubstr(codigo, 3, 8);
   EventSetTimer(10);
   Mostrar();
   return(INIT_SUCCEEDED);
  }

void OnDeinit(const int motivo) { EventKillTimer(); Comment(""); }

void OnTradeTransaction(const MqlTradeTransaction &t, const MqlTradeRequest &pedido, const MqlTradeResult &res)
  {
   if(t.type == TRADE_TRANSACTION_DEAL_ADD) g_pendente = true;
  }

void OnTimer()
  {
   if(g_pendente || TimeLocal() - g_ultimoEnvio >= KT_INTERVALO)
      Enviar();
  }

//+------------------------------------------------------------------+
string Codigo()
  {
   string c = CodigoLigacao;
   StringTrimLeft(c); StringTrimRight(c);
   return(c);
  }

// A diferença entre a hora do servidor e UTC, arredondada ao quarto de hora.
int Desvio()
  {
   double d = (double)(TimeTradeServer() - TimeGMT());
   return((int)MathRound(d / 900.0) * 900);
  }

string Iso(datetime servidor)
  {
   datetime utc = servidor - Desvio();
   string s = TimeToString(utc, TIME_DATE | TIME_SECONDS);   // 2026.11.06 14:22:05
   StringReplace(s, ".", "-");
   StringReplace(s, " ", "T");
   return(s + "Z");
  }

string Json(string s)
  {
   StringReplace(s, "\\", "\\\\");
   StringReplace(s, "\"", "\\\"");
   return("\"" + s + "\"");
  }

string Num(double v, int casas) { return(DoubleToString(v, casas)); }

string TipoConta()
  {
   long m = AccountInfoInteger(ACCOUNT_TRADE_MODE);
   if(m == ACCOUNT_TRADE_MODE_REAL)    return("real");
   if(m == ACCOUNT_TRADE_MODE_CONTEST) return("concurso");
   return("demo");
  }

//+------------------------------------------------------------------+
//| Uma posição fechada, montada a partir dos negócios dela.         |
//+------------------------------------------------------------------+
bool Posicao(ulong id, string &json, datetime &fecho)
  {
   if(PositionSelectByTicket(id)) return(false);         // ainda aberta
   if(!HistorySelectByPosition(id)) return(false);

   string   ativo = "";
   int      sentido = 0;
   double   volEnt = 0, volSai = 0, somaEnt = 0, somaSai = 0;
   double   lucro = 0, comissao = 0, swap = 0, slIni = 0, slFim = 0, tp = 0;
   datetime abertura = 0;
   fecho = 0;

   int n = HistoryDealsTotal();
   for(int i = 0; i < n; i++)
     {
      ulong d = HistoryDealGetTicket(i);
      if(d == 0) continue;
      long tipo = HistoryDealGetInteger(d, DEAL_TYPE);
      if(tipo != DEAL_TYPE_BUY && tipo != DEAL_TYPE_SELL) continue;
      long     entrada = HistoryDealGetInteger(d, DEAL_ENTRY);
      double   vol   = HistoryDealGetDouble(d, DEAL_VOLUME);
      double   preco = HistoryDealGetDouble(d, DEAL_PRICE);
      datetime t     = (datetime)HistoryDealGetInteger(d, DEAL_TIME);
      lucro    += HistoryDealGetDouble(d, DEAL_PROFIT);
      comissao += HistoryDealGetDouble(d, DEAL_COMMISSION) + HistoryDealGetDouble(d, DEAL_FEE);
      swap     += HistoryDealGetDouble(d, DEAL_SWAP);
      if(entrada == DEAL_ENTRY_IN)
        {
         if(ativo == "") ativo = HistoryDealGetString(d, DEAL_SYMBOL);
         if(sentido == 0) sentido = (tipo == DEAL_TYPE_BUY) ? 1 : -1;
         if(abertura == 0 || t < abertura) abertura = t;
         volEnt += vol; somaEnt += vol * preco;
         if(slIni == 0)
           {
            ulong ordem = (ulong)HistoryDealGetInteger(d, DEAL_ORDER);
            if(ordem > 0 && HistoryOrderSelect(ordem)) slIni = HistoryOrderGetDouble(ordem, ORDER_SL);
            if(slIni == 0) slIni = HistoryDealGetDouble(d, DEAL_SL);
           }
         if(tp == 0) tp = HistoryDealGetDouble(d, DEAL_TP);
        }
      else if(entrada == DEAL_ENTRY_OUT || entrada == DEAL_ENTRY_OUT_BY)
        {
         volSai += vol; somaSai += vol * preco;
         if(t >= fecho) { fecho = t; slFim = HistoryDealGetDouble(d, DEAL_SL); }
        }
     }
   if(sentido == 0 || volEnt <= 0 || volSai < volEnt - 1e-8) return(false);   // inversões e fechos parciais esperam

   double entradaMed = somaEnt / volEnt, saidaMed = somaSai / volSai;
   int casas = (int)SymbolInfoInteger(ativo, SYMBOL_DIGITS);
   if(casas <= 0) casas = 5;

   // O máximo a favor e contra, pelas velas de 1 minuto da vida da posição.
   string mfe = "null", mae = "null";
   MqlRates velas[];
   int nv = CopyRates(ativo, PERIOD_M1, abertura, fecho, velas);
   if(nv > 0)
     {
      double alto = velas[0].high, baixo = velas[0].low;
      for(int k = 1; k < nv; k++) { alto = MathMax(alto, velas[k].high); baixo = MathMin(baixo, velas[k].low); }
      double favor  = sentido > 0 ? alto - entradaMed : entradaMed - baixo;
      double contra = sentido > 0 ? entradaMed - baixo : alto - entradaMed;
      mfe = Num(MathMax(0, favor), casas);
      mae = Num(MathMax(0, contra), casas);
     }

   json = "{\"ticket\":" + Json(IntegerToString((long)id))
        + ",\"ativo\":" + Json(ativo)
        + ",\"direcao\":" + Json(sentido > 0 ? "Compra" : "Venda")
        + ",\"volume\":" + Num(volEnt, 2)
        + ",\"abertura\":" + Json(Iso(abertura))
        + ",\"fecho\":" + Json(Iso(fecho))
        + ",\"precoEntrada\":" + Num(entradaMed, casas)
        + ",\"precoSaida\":" + Num(saidaMed, casas)
        + ",\"slInicial\":" + Num(slIni, casas)
        + ",\"slFinal\":" + Num(slFim, casas)
        + ",\"tp\":" + Num(tp, casas)
        + ",\"lucro\":" + Num(lucro + comissao + swap, 2)
        + ",\"comissao\":" + Num(comissao, 2)
        + ",\"swap\":" + Num(swap, 2)
        + ",\"mfe\":" + mfe + ",\"mae\":" + mae + "}";
   return(true);
  }

//+------------------------------------------------------------------+
//| Envia o que fechou desde o último envio aceite.                  |
//+------------------------------------------------------------------+
void Enviar()
  {
   g_pendente = false;
   g_ultimoEnvio = TimeLocal();

   datetime desde = GlobalVariableCheck(g_marca) ? (datetime)GlobalVariableGet(g_marca) - 60
                                                  : TimeCurrent() - DiasHistorico * 86400;
   if(!HistorySelect(desde, TimeCurrent() + 86400)) { g_estado = "sem acesso ao histórico"; Mostrar(); return; }

   // Primeiro os ids das posições com fecho no período (a seleção muda a seguir),
   // com a hora do primeiro fecho de cada uma.
   ulong ids[];
   datetime saidas[];
   int n = HistoryDealsTotal();
   for(int i = 0; i < n; i++)
     {
      ulong d = HistoryDealGetTicket(i);
      long e = HistoryDealGetInteger(d, DEAL_ENTRY);
      if(e != DEAL_ENTRY_OUT && e != DEAL_ENTRY_OUT_BY) continue;
      ulong p = (ulong)HistoryDealGetInteger(d, DEAL_POSITION_ID);
      datetime t = (datetime)HistoryDealGetInteger(d, DEAL_TIME);
      int j = 0;
      for(; j < ArraySize(ids); j++) if(ids[j] == p) break;
      if(j == ArraySize(ids)) { ArrayResize(ids, j + 1); ArrayResize(saidas, j + 1); ids[j] = p; saidas[j] = t; }
      else if(t < saidas[j]) saidas[j] = t;
     }

   int total = ArraySize(ids), enviadas = 0;
   datetime maisRecente = 0, falhou = 0;   // falhou: o fecho mais antigo que não se conseguiu ler
   string lote = "";
   int noLote = 0;
   for(int i = 0; i < total; i++)
     {
      string js; datetime f;
      if(!Posicao(ids[i], js, f))
        {
         // Ainda aberta (fecho parcial): volta a aparecer quando fechar de vez. Fechada
         // e sem histórico legível: fica para o envio seguinte, a marca não passa dela.
         if(!PositionSelectByTicket(ids[i]) && (falhou == 0 || saidas[i] < falhou)) falhou = saidas[i];
         continue;
        }
      lote += (noLote ? "," : "") + js;
      noLote++;
      if(f > maisRecente) maisRecente = f;
      if(noLote == KT_LOTE)
        {
         if(!Pedido(lote)) return;
         enviadas += noLote; lote = ""; noLote = 0;
        }
     }
   if(!Pedido(lote)) return;   // o último lote, ou só um sinal de vida
   enviadas += noLote;

   if(falhou > 0 && (maisRecente == 0 || falhou <= maisRecente)) maisRecente = falhou - 1;
   if(maisRecente > 0) GlobalVariableSet(g_marca, (double)maisRecente);
   else if(!GlobalVariableCheck(g_marca)) GlobalVariableSet(g_marca, (double)TimeCurrent());
   g_estado = "ligado · " + TimeToString(TimeLocal(), TIME_MINUTES)
            + (enviadas ? " · " + IntegerToString(enviadas) + " operação(ões) enviadas" : "");
   Mostrar();
  }

bool Pedido(string ops)
  {
   string corpo = "{\"conta\":" + Json(IntegerToString(AccountInfoInteger(ACCOUNT_LOGIN)))
                + ",\"servidor\":" + Json(AccountInfoString(ACCOUNT_SERVER))
                + ",\"corretora\":" + Json(AccountInfoString(ACCOUNT_COMPANY))
                + ",\"moeda\":" + Json(AccountInfoString(ACCOUNT_CURRENCY))
                + ",\"tipo\":" + Json(TipoConta())
                + ",\"plataforma\":\"MT5\",\"versao\":\"" + KT_VERSAO + "\""
                // O saldo e o capital (com as posições abertas) no momento do envio, para a
                // perda diária e o painel; lidoEm deixa o servidor ignorar um envio atrasado.
                + ",\"saldo\":" + Num(AccountInfoDouble(ACCOUNT_BALANCE), 2)
                + ",\"capital\":" + Num(AccountInfoDouble(ACCOUNT_EQUITY), 2)
                + ",\"lidoEm\":" + Json(Iso(TimeCurrent()))
                + ",\"ops\":[" + ops + "]}";
   char dados[], resposta[];
   string cabecalhos = "Content-Type: application/json\r\nX-Kunanga-Token: " + Codigo() + "\r\n", recebidos;
   int tamanho = StringToCharArray(corpo, dados, 0, WHOLE_ARRAY, CP_UTF8);
   ArrayResize(dados, tamanho - 1);   // sem o zero final

   ResetLastError();
   int estado = WebRequest("POST", KT_URL, cabecalhos, 15000, dados, resposta, recebidos);
   if(estado == -1)
     {
      int e = GetLastError();
      if(e == 4014 && !g_avisouUrl)
        {
         g_avisouUrl = true;
         Alert("Kunanga Terminal: autoriza o endereço em Ferramentas → Opções → Expert Advisors → "
               "Permitir WebRequest: https://dbvkbhdsfqelgreuvnbg.supabase.co");
        }
      g_estado = e == 4014 ? "falta autorizar o WebRequest" : "sem ligação à internet (" + IntegerToString(e) + ")";
      g_pendente = true;
      Mostrar();
      return(false);
     }
   if(estado != 200)
     {
      string txt = CharArrayToString(resposta, 0, WHOLE_ARRAY, CP_UTF8);
      g_estado = "recusado (" + IntegerToString(estado) + "): " + txt;
      if(estado >= 500) g_pendente = true;
      Mostrar();
      return(false);
     }
   // O servidor diz quantas posições recusou e porquê: fica à vista no gráfico e no diário.
   string txt = CharArrayToString(resposta, 0, WHOLE_ARRAY, CP_UTF8);
   int k = StringFind(txt, "\"ignoradas\":");
   long recusadas = k >= 0 ? StringToInteger(StringSubstr(txt, k + 12, 6)) : 0;
   if(recusadas > 0)
     {
      g_avisoIgnoradas = "o servidor recusou " + IntegerToString(recusadas) + " posição(ões): " + txt;
      Print("Kunanga Terminal: ", g_avisoIgnoradas);
     }
   return(true);
  }

void Mostrar()
  {
   Comment("Kunanga Terminal · conta " + IntegerToString(AccountInfoInteger(ACCOUNT_LOGIN)) + "\n" + g_estado
           + (g_avisoIgnoradas != "" ? "\n" + g_avisoIgnoradas : ""));
  }
//+------------------------------------------------------------------+
