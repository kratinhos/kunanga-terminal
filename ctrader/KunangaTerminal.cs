// Kunanga Terminal — ligação automática da conta cTrader
//
// Envia para o Kunanga Terminal cada posição que fecha nesta conta
// (ativo, direção, lote, preços, stop inicial e final, resultado).
// Não abre, não fecha e não altera nenhuma operação: só lê.
//
// Este ficheiro é código C#. Não precisa de Python nem de mais nada
// instalado: só do cTrader para Windows ou Mac.
//
// Instalação
//  1. cTrader → Algo → separador cBots → New. Nome: KunangaTerminal;
//     linguagem: C# (não Python); From scratch. Carrega em Create.
//  2. No editor, apaga o código de exemplo (Ctrl+A) e cola este.
//     Carrega em Build (Ctrl+B).
//  3. Add instance (local, qualquer símbolo). Em Parameters, cola o
//     código de ligação gerado no Kunanga Terminal e carrega em Start cBot.
//  4. O cTrader avisa que o cBot pede acesso total (Full Access): aceita.
//     É por aí que as posições seguem para o terminal.
//  O cTrader tem de estar aberto com o cBot a correr para enviar; o que
//  fechar enquanto estiver desligado é enviado da próxima vez.
//
// O histórico do cTrader não guarda o stop com que a posição abriu. O cBot
// anota-o enquanto a posição está aberta: com o cBot a correr desde a
// entrada, o stop inicial chega certo; antes disso, segue o stop final.

using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Net.Http;
using System.Text;
using cAlgo.API;

namespace cAlgo.Robots
{
    [Robot(TimeZone = TimeZones.UTC, AccessRights = AccessRights.FullAccess)]
    public class KunangaTerminal : Robot
    {
        [Parameter("Código de ligação", DefaultValue = "")]
        public string CodigoLigacao { get; set; }

        [Parameter("Na primeira vez, enviar os últimos N dias", DefaultValue = 30, MinValue = 1, MaxValue = 365)]
        public int DiasHistorico { get; set; }

        private const string Url = "https://dbvkbhdsfqelgreuvnbg.supabase.co/functions/v1/conta";
        private const int Lote = 200;
        private string _avisoIgnoradas = "";
        private const int IntervaloSegundos = 300;

        private static readonly HttpClient Cliente = new HttpClient { Timeout = TimeSpan.FromSeconds(15) };
        private readonly Dictionary<long, double> _stopInicial = new Dictionary<long, double>();
        private string _codigo, _marca, _estado = "a iniciar";
        private bool _pendente = true;
        private DateTime _ultimoEnvio = DateTime.MinValue;

        protected override void OnStart()
        {
            _codigo = (CodigoLigacao ?? "").Trim();
            if (_codigo.Length != 67 || !_codigo.StartsWith("kt_"))
            {
                Print("Kunanga Terminal: cola nos parâmetros o código de ligação gerado no terminal (começa por kt_).");
                Stop();
                return;
            }
            _marca = "KT_" + Account.Number + "_" + _codigo.Substring(3, 8);

            foreach (var p in Positions) Anotar(p);
            Positions.Opened += (a) => Anotar(a.Position);
            Positions.Modified += (a) => Anotar(a.Position);
            Positions.Closed += (a) => _pendente = true;

            Timer.Start(10);
            Mostrar();
        }

        protected override void OnTimer()
        {
            if (_pendente || (DateTime.UtcNow - _ultimoEnvio).TotalSeconds >= IntervaloSegundos)
                Enviar();
        }

        protected override void OnStop() { Chart.DrawStaticText("kt", "", VerticalAlignment.Top, HorizontalAlignment.Left, Color.Gray); }

        private void Anotar(Position p)
        {
            if (p.StopLoss.HasValue && !_stopInicial.ContainsKey(p.Id)) _stopInicial[p.Id] = p.StopLoss.Value;
        }

        private DateTime Desde()
        {
            var guardado = LocalStorage.GetString(_marca, LocalStorageScope.Device);
            DateTime d;
            if (!string.IsNullOrEmpty(guardado) && DateTime.TryParse(guardado, CultureInfo.InvariantCulture,
                    DateTimeStyles.AdjustToUniversal | DateTimeStyles.AssumeUniversal, out d))
                return d.AddMinutes(-1);
            return Server.Time.AddDays(-DiasHistorico);
        }

        // O robô corre em UTC (TimeZone acima): as horas do cTrader já vêm em UTC, mas sem o
        // fuso marcado. ToUniversalTime() tratava-as como hora deste computador e, em Luanda,
        // atrasava tudo uma hora: o fecho das 00:30 caía no dia anterior.
        private static string Iso(DateTime t) =>
            (t.Kind == DateTimeKind.Local ? t.ToUniversalTime() : DateTime.SpecifyKind(t, DateTimeKind.Utc))
                .ToString("yyyy-MM-dd'T'HH:mm:ss'Z'", CultureInfo.InvariantCulture);
        private static string Num(double v, int casas) => Math.Round(v, casas).ToString("0.########", CultureInfo.InvariantCulture);
        private static string Json(string s) => "\"" + (s ?? "").Replace("\\", "\\\\").Replace("\"", "\\\"") + "\"";

        private void Enviar()
        {
            _pendente = false;
            _ultimoEnvio = DateTime.UtcNow;
            var desde = Desde();
            var abertas = new HashSet<long>(Positions.Select(p => (long)p.Id));

            // Cada fecho (total ou parcial) é um registo do histórico; junta-se por posição.
            // Escolhem-se as posições com algum fecho recente e depois juntam-se TODOS os fechos
            // delas: filtrar os registos pela data deixava de fora os parciais mais antigos, e o
            // volume e o resultado chegavam ao terminal só com a última parte.
            var recentes = new HashSet<long>(History
                .Where(h => h.ClosingTime >= desde && !abertas.Contains(h.PositionId))
                .Select(h => (long)h.PositionId));
            var porPosicao = History
                .Where(h => recentes.Contains(h.PositionId))
                .GroupBy(h => h.PositionId)
                .ToList();

            var ops = new List<string>();
            var maisRecente = DateTime.MinValue;
            foreach (var g in porPosicao)
            {
                var fechos = g.ToList();
                var primeiro = fechos.OrderBy(h => h.EntryTime).First();
                var ultimo = fechos.OrderBy(h => h.ClosingTime).Last();
                var simbolo = Symbols.GetSymbol(primeiro.SymbolName);
                int casas = simbolo != null ? simbolo.Digits : 5;
                double lotes = fechos.Sum(h => h.Quantity);
                if (lotes <= 0) continue;
                double entrada = fechos.Sum(h => h.EntryPrice * h.Quantity) / lotes;
                double saida = fechos.Sum(h => h.ClosingPrice * h.Quantity) / lotes;
                double comissao = fechos.Sum(h => h.Commissions);
                double swap = fechos.Sum(h => h.Swap);
                double liquido = fechos.Sum(h => h.NetProfit);
                double sl;
                string slIni = _stopInicial.TryGetValue(g.Key, out sl) ? Num(sl, casas) : "null";

                ops.Add("{\"ticket\":" + Json(g.Key.ToString(CultureInfo.InvariantCulture))
                    + ",\"ativo\":" + Json(primeiro.SymbolName)
                    + ",\"direcao\":" + Json(primeiro.TradeType == TradeType.Buy ? "Compra" : "Venda")
                    + ",\"volume\":" + Num(lotes, 2)
                    + ",\"abertura\":" + Json(Iso(primeiro.EntryTime))
                    + ",\"fecho\":" + Json(Iso(ultimo.ClosingTime))
                    + ",\"precoEntrada\":" + Num(entrada, casas)
                    + ",\"precoSaida\":" + Num(saida, casas)
                    + ",\"slInicial\":" + slIni
                    + ",\"slFinal\":null,\"tp\":null"
                    + ",\"lucro\":" + Num(liquido, 2)
                    + ",\"comissao\":" + Num(comissao, 2)
                    + ",\"swap\":" + Num(swap, 2)
                    + ",\"mfe\":null,\"mae\":null}");
                if (ultimo.ClosingTime > maisRecente) maisRecente = ultimo.ClosingTime;
            }

            for (int i = 0; i < ops.Count; i += Lote)
                if (!Pedido(string.Join(",", ops.Skip(i).Take(Lote)))) return;
            if (ops.Count == 0 && !Pedido("")) return;   // só um sinal de vida

            foreach (var g in porPosicao) _stopInicial.Remove(g.Key);
            if (maisRecente > DateTime.MinValue)
            {
                LocalStorage.SetString(_marca, Iso(maisRecente), LocalStorageScope.Device);
                LocalStorage.Flush(LocalStorageScope.Device);
            }
            _estado = "ligado · " + DateTime.Now.ToString("HH:mm") + (ops.Count > 0 ? " · " + ops.Count + " operação(ões) enviadas" : "");
            Mostrar();
        }

        private bool Pedido(string ops)
        {
            var corpo = "{\"plataforma\":\"cTrader\""
                + ",\"conta\":" + Json(Account.Number.ToString(CultureInfo.InvariantCulture))
                + ",\"servidor\":" + Json("cTrader")
                + ",\"corretora\":" + Json(Account.BrokerName)
                + ",\"moeda\":" + Json(Account.Asset.Name)
                + ",\"tipo\":" + Json(Account.IsLive ? "real" : "demo")
                + ",\"versao\":\"ctrader-1.10\""
                // O saldo e o capital (com as posições abertas) no momento do envio; lidoEm
                // deixa o servidor ignorar um envio que chegue depois de um mais recente.
                + ",\"saldo\":" + Num(Account.Balance, 2)
                + ",\"capital\":" + Num(Account.Equity, 2)
                + ",\"lidoEm\":" + Json(Iso(Server.Time))
                + ",\"ops\":[" + ops + "]}";
            try
            {
                var pedido = new HttpRequestMessage(System.Net.Http.HttpMethod.Post, Url)
                {
                    Content = new StringContent(corpo, Encoding.UTF8, "application/json")
                };
                pedido.Headers.Add("X-Kunanga-Token", _codigo);
                var r = Cliente.SendAsync(pedido).GetAwaiter().GetResult();
                if (!r.IsSuccessStatusCode)
                {
                    var txt = r.Content.ReadAsStringAsync().GetAwaiter().GetResult();
                    _estado = "recusado (" + (int)r.StatusCode + "): " + txt;
                    if ((int)r.StatusCode >= 500) _pendente = true;
                    Mostrar();
                    return false;
                }
                // O servidor diz quantas posições recusou e porquê: fica à vista no gráfico e no registo.
                var resposta = r.Content.ReadAsStringAsync().GetAwaiter().GetResult();
                var k = resposta.IndexOf("\"ignoradas\":", StringComparison.Ordinal);
                if (k >= 0 && !resposta.Substring(k + 12).TrimStart().StartsWith("0", StringComparison.Ordinal))
                {
                    _avisoIgnoradas = "o servidor recusou posições: " + resposta;
                    Print("Kunanga Terminal: " + _avisoIgnoradas);
                }
                return true;
            }
            catch (Exception e)
            {
                _estado = "sem ligação à internet (" + e.GetType().Name + ")";
                _pendente = true;
                Mostrar();
                return false;
            }
        }

        private void Mostrar()
        {
            Chart.DrawStaticText("kt", "Kunanga Terminal · conta cTrader " + Account.Number + "\n" + _estado
                + (_avisoIgnoradas != "" ? "\n" + _avisoIgnoradas : ""),
                VerticalAlignment.Top, HorizontalAlignment.Left, Color.Gray);
        }
    }
}
