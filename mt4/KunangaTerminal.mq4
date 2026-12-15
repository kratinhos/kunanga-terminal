//+------------------------------------------------------------------+
//| Kunanga Terminal — ligação automática da conta MT4               |
//|                                                                  |
//| Envia para o Kunanga Terminal cada ordem que fecha nesta conta   |
//| (ativo, direção, lote, preços, stop inicial e final, resultado). |
//| Não abre, não fecha e não altera nenhuma operação: só lê.        |
//|                                                                  |
//| Instalação                                                       |
//|  1. MT4 → Ficheiro → Abrir pasta de dados → MQL4 → Experts:      |
//|     copia este ficheiro para lá. No MetaEditor, Compilar (F7).   |
//|  2. MT4 → Ferramentas → Opções → Expert Advisors → marca         |
//|     "Permitir WebRequest para os URL listados" e acrescenta      |
//|     https://dbvkbhdsfqelgreuvnbg.supabase.co                      |
//|  3. Arrasta o EA para um gráfico qualquer, cola o código de      |
//|     ligação gerado no terminal e ativa o AutoTrading.            |
//|  O MT4 tem de estar aberto para enviar; o que fechar enquanto    |
//|  estiver desligado é enviado da próxima vez que abrir.           |
//|                                                                  |
//| O histórico do MT4 só guarda o stop final de cada ordem. Para    |
//| saber o stop com que a ordem abriu, o EA anota-o enquanto a      |
//| ordem está aberta: com o EA ligado desde a entrada, o stop       |
//| inicial chega certo; antes disso, segue o stop final.            |
//+------------------------------------------------------------------+
#property copyright   "Kunanga Terminal"
#property version     "1.10"
#property description "Envia as ordens fechadas desta conta para o Kunanga Terminal. Só lê: não opera."
#property strict

input string CodigoLigacao = "";   // Código de ligação (gerado no Kunanga Terminal)
input int    DiasHistorico = 30;   // Na primeira vez, enviar os últimos N dias

#define KT_URL       "https://dbvkbhdsfqelgreuvnbg.supabase.co/functions/v1/conta"
#define KT_LOTE      200           // ordens por pedido
#define KT_INTERVALO 300           // segundos entre envios de rotina

string   g_marca;                   // variável global com o fecho mais recente já enviado
int      g_historico  = -1;         // quantas ordens tinha o histórico no último olhar
datetime g_ultimoEnvio = 0;
bool     g_pendente   = true;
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
   g_marca = "KT_" + IntegerToString(AccountNumber()) + "_" + StringSubstr(codigo, 3, 8);
   EventSetTimer(10);
   AnotarStops();
   Mostrar();
   return(INIT_SUCCEEDED);
  }

void OnDeinit(const int motivo) { EventKillTimer(); Comment(""); }

void OnTimer()
  {
   AnotarStops();
   int h = OrdersHistoryTotal();
   if(h != g_historico) { g_historico = h; g_pendente = true; }
   if(g_pendente || TimeLocal() - g_ultimoEnvio >= KT_INTERVALO)
      Enviar();
  }

//+------------------------------------------------------------------+
string Codigo() { return(StringTrimRight(StringTrimLeft(CodigoLigacao))); }

// O stop com que cada ordem aberta começou, guardado numa variável global.
string ChaveStop(int ticket) { return("KT_SL_" + IntegerToString(ticket)); }

void AnotarStops()
  {
   for(int i = OrdersTotal() - 1; i >= 0; i--)
     {
      if(!OrderSelect(i, SELECT_BY_POS, MODE_TRADES)) continue;
      if(OrderType() > OP_SELL) continue;
      string k = ChaveStop(OrderTicket());
      if(!GlobalVariableCheck(k) && OrderStopLoss() > 0) GlobalVariableSet(k, OrderStopLoss());
     }
  }

// A diferença entre a hora do servidor e UTC, arredondada ao quarto de hora.
int Desvio()
  {
   double d = (double)(TimeCurrent() - TimeGMT());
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

//+------------------------------------------------------------------+
//| A ordem selecionada no histórico, em JSON.                       |
//+------------------------------------------------------------------+
string Ordem()
  {
   string ativo = OrderSymbol();
   int    casas = (int)MarketInfo(ativo, MODE_DIGITS);
   if(casas <= 0) casas = 5;
   int    sentido = OrderType() == OP_BUY ? 1 : -1;
   double entrada = OrderOpenPrice();

   string k = ChaveStop(OrderTicket());
   double slIni = GlobalVariableCheck(k) ? GlobalVariableGet(k) : OrderStopLoss();

   // O máximo a favor e contra, pelas velas de 1 minuto da vida da ordem.
   string mfe = "null", mae = "null";
   MqlRates velas[];
   int nv = CopyRates(ativo, PERIOD_M1, OrderOpenTime(), OrderCloseTime(), velas);
   if(nv > 0)
     {
      double alto = velas[0].high, baixo = velas[0].low;
      for(int j = 1; j < nv; j++) { alto = MathMax(alto, velas[j].high); baixo = MathMin(baixo, velas[j].low); }
      double favor  = sentido > 0 ? alto - entrada : entrada - baixo;
      double contra = sentido > 0 ? entrada - baixo : alto - entrada;
      mfe = Num(MathMax(0, favor), casas);
      mae = Num(MathMax(0, contra), casas);
     }

   return("{\"ticket\":" + Json(IntegerToString(OrderTicket()))
        + ",\"ativo\":" + Json(ativo)
        + ",\"direcao\":" + Json(sentido > 0 ? "Compra" : "Venda")
        + ",\"volume\":" + Num(OrderLots(), 2)
        + ",\"abertura\":" + Json(Iso(OrderOpenTime()))
        + ",\"fecho\":" + Json(Iso(OrderCloseTime()))
        + ",\"precoEntrada\":" + Num(entrada, casas)
        + ",\"precoSaida\":" + Num(OrderClosePrice(), casas)
        + ",\"slInicial\":" + Num(slIni, casas)
        + ",\"slFinal\":" + Num(OrderStopLoss(), casas)
        + ",\"tp\":" + Num(OrderTakeProfit(), casas)
        + ",\"lucro\":" + Num(OrderProfit() + OrderCommission() + OrderSwap(), 2)
        + ",\"comissao\":" + Num(OrderCommission(), 2)
        + ",\"swap\":" + Num(OrderSwap(), 2)
        + ",\"mfe\":" + mfe + ",\"mae\":" + mae + "}");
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
   int total = OrdersHistoryTotal(), enviadas = 0, noLote = 0;
   datetime maisRecente = 0;
   string lote = "";
   int tickets[];
   for(int i = 0; i < total; i++)
     {
      if(!OrderSelect(i, SELECT_BY_POS, MODE_HISTORY)) continue;
      if(OrderType() > OP_SELL) continue;                  // pendentes canceladas, depósitos
      if(OrderCloseTime() < desde) continue;
      lote += (noLote ? "," : "") + Ordem();
      noLote++;
      if(OrderCloseTime() > maisRecente) maisRecente = OrderCloseTime();
      int nt = ArraySize(tickets); ArrayResize(tickets, nt + 1); tickets[nt] = OrderTicket();
      if(noLote == KT_LOTE)
        {
         if(!Pedido(lote)) return;
         enviadas += noLote; lote = ""; noLote = 0;
        }
     }
   if(!Pedido(lote)) return;   // o último lote, ou só um sinal de vida
   enviadas += noLote;
   for(int t = 0; t < ArraySize(tickets); t++) GlobalVariableDel(ChaveStop(tickets[t]));   // já seguiram

   if(maisRecente > 0) GlobalVariableSet(g_marca, (double)maisRecente);
   else if(!GlobalVariableCheck(g_marca)) GlobalVariableSet(g_marca, (double)TimeCurrent());
   g_estado = "ligado · " + TimeToString(TimeLocal(), TIME_MINUTES)
            + (enviadas ? " · " + IntegerToString(enviadas) + " operação(ões) enviadas" : "");
   Mostrar();
  }

bool Pedido(string ops)
  {
   string corpo = "{\"plataforma\":\"MT4\""
                + ",\"conta\":" + Json(IntegerToString(AccountNumber()))
                + ",\"servidor\":" + Json(AccountServer())
                + ",\"corretora\":" + Json(AccountCompany())
                + ",\"moeda\":" + Json(AccountCurrency())
                + ",\"tipo\":" + Json(IsDemo() ? "demo" : "real")
                + ",\"versao\":\"mt4-1.10\""
                // O saldo e o capital (com as ordens abertas) no momento do envio; lidoEm
                // deixa o servidor ignorar um envio que chegue depois de um mais recente.
                + ",\"saldo\":" + Num(AccountBalance(), 2)
                + ",\"capital\":" + Num(AccountEquity(), 2)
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
      if(e == 4060 || e == 4014)
        {
         if(!g_avisouUrl)
           {
            g_avisouUrl = true;
            Alert("Kunanga Terminal: autoriza o endereço em Ferramentas → Opções → Expert Advisors → "
                  "Permitir WebRequest: https://dbvkbhdsfqelgreuvnbg.supabase.co");
           }
         g_estado = "falta autorizar o WebRequest";
        }
      else g_estado = "sem ligação à internet (" + IntegerToString(e) + ")";
      g_pendente = true;
      Mostrar();
      return(false);
     }
   if(estado != 200)
     {
      g_estado = "recusado (" + IntegerToString(estado) + "): " + CharArrayToString(resposta, 0, WHOLE_ARRAY, CP_UTF8);
      if(estado >= 500) g_pendente = true;
      Mostrar();
      return(false);
     }
   // O servidor diz quantas posições recusou e porquê: fica à vista no gráfico e no diário.
   string txt = CharArrayToString(resposta, 0, WHOLE_ARRAY, CP_UTF8);
   int k = StringFind(txt, "\"ignoradas\":");
   int recusadas = k >= 0 ? (int)StringToInteger(StringSubstr(txt, k + 12, 6)) : 0;
   if(recusadas > 0)
     {
      g_avisoIgnoradas = "o servidor recusou " + IntegerToString(recusadas) + " posição(ões): " + txt;
      Print("Kunanga Terminal: ", g_avisoIgnoradas);
     }
   return(true);
  }

void Mostrar()
  {
   Comment("Kunanga Terminal · conta MT4 " + IntegerToString(AccountNumber()) + "\n" + g_estado
           + (g_avisoIgnoradas != "" ? "\n" + g_avisoIgnoradas : ""));
  }
//+------------------------------------------------------------------+
