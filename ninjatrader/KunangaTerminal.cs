// Kunanga Terminal: ligação automática das contas do NinjaTrader 8
//
// Envia para o Kunanga Terminal cada posição que fecha nas contas ligadas ao
// NinjaTrader (ativo, direção, contratos, preços, stop, resultado).
// Não abre, não fecha e não altera nenhuma ordem: só lê.
//
// Instalação
//  1. Copia este ficheiro para Documentos\NinjaTrader 8\bin\Custom\AddOns.
//  2. No NinjaTrader: New → NinjaScript Editor e carrega em F5 (compilar).
//  3. No Control Center: Tools → Kunanga Terminal, cola o código de ligação
//     gerado no terminal e carrega em Guardar.
//  O NinjaTrader tem de estar aberto e ligado à corretora para enviar.
//
// Uma posição vai de zero a zero: entradas e saídas parciais juntam-se numa só
// operação. Se o robô só apanhou parte de uma posição (por exemplo, porque foi
// instalado com ela aberta), não a envia: mais vale faltar do que chegar errada.
//
// O NinjaTrader só dá a um Add-On as execuções da sessão. O histórico antigo
// entra no terminal com o ficheiro CSV (Journal → Importar histórico).

using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Net;
using System.Text;
using System.Threading;
using System.Windows;
using System.Windows.Controls;
using NinjaTrader.Cbi;
using NinjaTrader.Gui;
using NinjaTrader.Gui.Tools;

namespace NinjaTrader.NinjaScript.AddOns
{
    public class KunangaTerminal : AddOnBase
    {
        /* ============================ O LIVRO ============================
           Junta as execuções de um ativo, numa conta, em posições fechadas.
           Não usa nada do NinjaTrader, para se poder testar sozinho
           (tests/ninjatrader). */
        public class Execucao
        {
            public string Id;
            public DateTime Utc;
            public int Lado;            // +1 compra, -1 venda
            public int Quantidade;
            public double Preco;
            public double Comissao;
        }

        public class Operacao
        {
            public string Conta, Ticket, Ativo, Direcao;
            public int Volume;
            public DateTime Abertura, Fecho;
            public double Entrada, Saida, Lucro, Comissao;
            public double StopInicial, StopFinal;       // 0 = sem stop
        }

        public class Livro
        {
            public string Conta, Instrumento, Ativo;
            public double ValorPonto = 1;
            public int Net;
            public bool Incompleto;                     // falta o início ou o fim desta posição
            public double StopInicial, StopFinal;
            public List<Execucao> Pernas = new List<Execucao>();

            /// <summary>A posição real difere da soma das execuções: acerta, e não envia esta posição.</summary>
            public void Acertar(int diferenca)
            {
                if (diferenca == 0) return;
                Net += diferenca;
                Incompleto = true;
                if (Net == 0) Limpar();
            }

            /// <summary>Junta uma execução. Devolve a operação, se a posição fechou.</summary>
            public Operacao Juntar(Execucao x)
            {
                if (x.Quantidade <= 0 || x.Lado == 0) return null;
                int aberta = Math.Abs(Net);
                bool contra = Net != 0 && Math.Sign(Net) != x.Lado;
                if (!contra || x.Quantidade <= aberta) return Parte(x, x.Quantidade);
                // Inverteu: uma parte fecha a posição, o resto abre a contrária.
                var fechada = Parte(x, aberta);
                Parte(x, x.Quantidade - aberta);
                return fechada;
            }

            private Operacao Parte(Execucao x, int quantidade)
            {
                Pernas.Add(new Execucao { Id = x.Id, Utc = x.Utc, Lado = x.Lado, Quantidade = quantidade, Preco = x.Preco,
                    Comissao = x.Comissao * quantidade / x.Quantidade });
                Net += x.Lado * quantidade;
                if (Net != 0) return null;
                var op = Incompleto ? null : Fechar();
                Limpar();
                return op;
            }

            private Operacao Fechar()
            {
                int lado = Pernas[0].Lado;
                var entradas = Pernas.Where(p => p.Lado == lado).ToList();
                var saidas = Pernas.Where(p => p.Lado != lado).ToList();
                int volume = entradas.Sum(p => p.Quantidade);
                double pagou = entradas.Sum(p => p.Preco * p.Quantidade), recebeu = saidas.Sum(p => p.Preco * p.Quantidade);
                double comissao = Pernas.Sum(p => p.Comissao);
                return new Operacao
                {
                    Conta = Conta, Ativo = Ativo, Direcao = lado > 0 ? "Compra" : "Venda", Volume = volume,
                    Ticket = Curto(Pernas[0].Id),
                    Abertura = Pernas[0].Utc, Fecho = Pernas[Pernas.Count - 1].Utc,
                    Entrada = pagou / volume, Saida = recebeu / volume,
                    Comissao = -comissao, Lucro = (recebeu - pagou) * lado * ValorPonto - comissao,
                    StopInicial = StopInicial, StopFinal = StopFinal
                };
            }

            public void AnotarStop(double preco)
            {
                if (Net == 0 || preco <= 0) return;
                if (StopInicial == 0) StopInicial = preco;
                StopFinal = preco;
            }

            private void Limpar()
            {
                Pernas.Clear(); Net = 0; Incompleto = false; StopInicial = 0; StopFinal = 0;
            }

            /// <summary>O servidor guarda 30 caracteres de ticket: um id maior fica com um resumo no fim.</summary>
            public static string Curto(string id)
            {
                if (id.Length <= 30) return id;
                uint h = 2166136261;
                foreach (char c in id) h = unchecked((h ^ c) * 16777619);
                return id.Substring(0, 21) + "-" + h.ToString("x8");
            }
        }

        /* O que se escreve: o pedido ao servidor e o ficheiro de estado. Também sem nada do NinjaTrader. */
        public static class Texto
        {
            public static string Iso(DateTime t) { return t.ToString("yyyy-MM-dd'T'HH:mm:ss'Z'", CultureInfo.InvariantCulture); }
            public static string Num(double v, int casas) { return Math.Round(v, casas).ToString("0.########", CultureInfo.InvariantCulture); }
            public static string Json(string s)
            {
                var b = new StringBuilder("\"");
                foreach (char c in s ?? "")
                    if (c == '"' || c == '\\') b.Append('\\').Append(c);
                    else if (c >= ' ') b.Append(c);
                return b.Append('"').ToString();
            }

            public static string Linha(Operacao o)
            {
                return "{\"ticket\":" + Json(o.Ticket) + ",\"ativo\":" + Json(o.Ativo) + ",\"direcao\":" + Json(o.Direcao)
                    + ",\"volume\":" + o.Volume.ToString(CultureInfo.InvariantCulture)
                    + ",\"abertura\":" + Json(Iso(o.Abertura)) + ",\"fecho\":" + Json(Iso(o.Fecho))
                    + ",\"precoEntrada\":" + Num(o.Entrada, 8) + ",\"precoSaida\":" + Num(o.Saida, 8)
                    + ",\"slInicial\":" + (o.StopInicial > 0 ? Num(o.StopInicial, 8) : "null")
                    + ",\"slFinal\":" + (o.StopFinal > 0 ? Num(o.StopFinal, 8) : "null") + ",\"tp\":null"
                    + ",\"lucro\":" + Num(o.Lucro, 2) + ",\"comissao\":" + Num(o.Comissao, 2) + ",\"swap\":0,\"mfe\":null,\"mae\":null}";
            }

            public static bool CodigoValido(string c)
            {
                return c.Length == 67 && c.StartsWith("kt_", StringComparison.Ordinal)
                    && c.Substring(3).All(x => (x >= '0' && x <= '9') || (x >= 'a' && x <= 'f'));
            }

            private static string D(double v) { return v.ToString("R", CultureInfo.InvariantCulture); }
            private static double D(string s) { return double.Parse(s, CultureInfo.InvariantCulture); }
            private static string N(int v) { return v.ToString(CultureInfo.InvariantCulture); }
            private static int N(string s) { return int.Parse(s, CultureInfo.InvariantCulture); }
            private static string T(DateTime t) { return t.Ticks.ToString(CultureInfo.InvariantCulture); }
            private static DateTime T(string s) { return new DateTime(long.Parse(s, CultureInfo.InvariantCulture), DateTimeKind.Utc); }

            public static List<string> Escrever(IEnumerable<Livro> livros, IEnumerable<Operacao> ops, IEnumerable<KeyValuePair<string, DateTime>> vistas)
            {
                var l = new List<string>();
                foreach (var b in livros)
                {
                    l.Add(string.Join("\t", "L", b.Conta, b.Instrumento, b.Ativo, D(b.ValorPonto), N(b.Net), b.Incompleto ? "1" : "0", D(b.StopInicial), D(b.StopFinal)));
                    foreach (var p in b.Pernas)
                        l.Add(string.Join("\t", "P", p.Id, T(p.Utc), N(p.Lado), N(p.Quantidade), D(p.Preco), D(p.Comissao)));
                }
                foreach (var o in ops)
                    l.Add(string.Join("\t", "O", o.Conta, o.Ticket, o.Ativo, o.Direcao, N(o.Volume), T(o.Abertura), T(o.Fecho),
                        D(o.Entrada), D(o.Saida), D(o.Lucro), D(o.Comissao), D(o.StopInicial), D(o.StopFinal)));
                foreach (var v in vistas) l.Add("V\t" + v.Key + "\t" + T(v.Value));
                return l;
            }

            public static void Ler(IEnumerable<string> linhas, List<Livro> livros, List<Operacao> ops, Dictionary<string, DateTime> vistas)
            {
                Livro b = null;
                foreach (var linha in linhas)
                {
                    var c = linha.Split('\t');
                    if (c[0] == "L")
                        livros.Add(b = new Livro { Conta = c[1], Instrumento = c[2], Ativo = c[3], ValorPonto = D(c[4]), Net = N(c[5]),
                            Incompleto = c[6] == "1", StopInicial = D(c[7]), StopFinal = D(c[8]) });
                    else if (c[0] == "P" && b != null)
                        b.Pernas.Add(new Execucao { Id = c[1], Utc = T(c[2]), Lado = N(c[3]), Quantidade = N(c[4]), Preco = D(c[5]), Comissao = D(c[6]) });
                    else if (c[0] == "O")
                        ops.Add(new Operacao { Conta = c[1], Ticket = c[2], Ativo = c[3], Direcao = c[4], Volume = N(c[5]), Abertura = T(c[6]), Fecho = T(c[7]),
                            Entrada = D(c[8]), Saida = D(c[9]), Lucro = D(c[10]), Comissao = D(c[11]), StopInicial = D(c[12]), StopFinal = D(c[13]) });
                    else if (c[0] == "V") vistas[c[1]] = T(c[2]);
                }
            }
        }

        /* ============================ O ROBÔ ============================ */

        private const string Url = "https://dbvkbhdsfqelgreuvnbg.supabase.co/functions/v1/conta";
        private const int Lote = 200;
        private const int CicloMs = 10000;
        private const int SinalDeVidaSegundos = 900;
        private const int EsperaInicialSegundos = 15;       // a corretora demora a entregar posições e execuções
        private const int DesacertoSegundos = 25;           // a posição e as execuções não chegam no mesmo instante

        private readonly object _trinco = new object();
        private readonly Dictionary<string, Livro> _livros = new Dictionary<string, Livro>();
        private readonly Dictionary<string, DateTime> _vistas = new Dictionary<string, DateTime>();
        private readonly List<Operacao> _porEnviar = new List<Operacao>();
        private readonly Dictionary<string, DateTime> _ligadaDesde = new Dictionary<string, DateTime>();
        private readonly HashSet<string> _semeadas = new HashSet<string>();
        private readonly Dictionary<string, DateTime> _desacertos = new Dictionary<string, DateTime>();
        private readonly HashSet<Account> _subscritas = new HashSet<Account>();
        // A última vez que cada conta falou com o servidor: o sinal de vida é por conta.
        private readonly Dictionary<string, DateTime> _contactoPorConta = new Dictionary<string, DateTime>();

        private Timer _relogio;
        private int _aCorrer;
        private bool _ligado;
        private string _codigo = "", _estado = "à espera do código de ligação";
        private bool _comSimulacao;
        private DateTime _proximoEnvio = DateTime.MinValue, _ultimoContacto = DateTime.MinValue;
        private string _avisoIgnoradas = "";
        private int _enviadas;

        private NTMenuItem _menu, _menuPai;
        private Window _janela;
        private TextBlock _txtEstado;

        private class Retrato
        {
            public Account Conta;
            public string Nome;
            public List<Execution> Execucoes;
            public Dictionary<string, int> Posicoes = new Dictionary<string, int>();
            public List<KeyValuePair<string, double>> StopsDeVenda = new List<KeyValuePair<string, double>>();
            public List<KeyValuePair<string, double>> StopsDeCompra = new List<KeyValuePair<string, double>>();
        }

        protected override void OnStateChange()
        {
            if (State == State.SetDefaults)
            {
                Description = "Envia as posições fechadas para o Kunanga Terminal. Só lê: não mexe em ordens.";
                Name = "KunangaTerminal";
            }
            else if ((State == State.Configure || State == State.Active) && !_ligado)
            {
                _ligado = true;
                LerConfiguracao();
                LerEstado();
                _relogio = new Timer(Ciclo, null, 3000, CicloMs);
            }
            else if (State == State.Terminated && _ligado)
            {
                _ligado = false;
                if (_relogio != null) { _relogio.Dispose(); _relogio = null; }
                lock (_subscritas)
                {
                    foreach (var c in _subscritas) { c.ExecutionUpdate -= AoExecutar; c.OrderUpdate -= AoMudarOrdem; }
                    _subscritas.Clear();
                }
            }
        }

        /* --- O que se lê do NinjaTrader -------------------------------------- */

        private void AoExecutar(object sender, ExecutionEventArgs e) { Acordar(); }
        private void AoMudarOrdem(object sender, OrderEventArgs e) { Acordar(); }

        /// <summary>Corre um ciclo daqui a um segundo: dá tempo a que a posição e o stop fiquem registados.</summary>
        private void Acordar()
        {
            var r = _relogio;
            if (r == null) return;
            try { r.Change(1000, CicloMs); } catch (ObjectDisposedException) { }
        }

        private bool Interessa(Account c)
        {
            if (c == null || c.Name == "Backtest" || c.Provider == Provider.Playback) return false;
            return _comSimulacao || c.Provider != Provider.Simulator;
        }

        private static string Chave(string conta, Instrument i) { return conta + "|" + i.FullName; }

        /// <summary>Uma cópia do que interessa de cada conta. Nunca se seguram dois trincos ao mesmo tempo.</summary>
        private List<Retrato> Fotografar()
        {
            List<Account> contas;
            lock (Account.All) contas = Account.All.ToList();
            var agora = DateTime.UtcNow;
            var lista = new List<Retrato>();
            foreach (var c in contas)
            {
                if (!Interessa(c)) continue;
                if (c.ConnectionStatus != ConnectionStatus.Connected) { _ligadaDesde.Remove(c.Name); continue; }
                bool nova;
                lock (_subscritas) nova = _subscritas.Add(c);
                if (nova) { c.ExecutionUpdate += AoExecutar; c.OrderUpdate += AoMudarOrdem; }
                if (!_ligadaDesde.ContainsKey(c.Name)) _ligadaDesde[c.Name] = agora;
                if ((agora - _ligadaDesde[c.Name]).TotalSeconds < EsperaInicialSegundos) continue;

                var r = new Retrato { Conta = c, Nome = c.Name };
                lock (c.Executions) r.Execucoes = c.Executions.Where(x => x != null && x.Instrument != null && !x.IsSod).ToList();
                lock (c.Positions)
                    foreach (var p in c.Positions)
                        if (p != null && p.Instrument != null && p.MarketPosition != MarketPosition.Flat)
                            r.Posicoes[Chave(c.Name, p.Instrument)] = p.MarketPosition == MarketPosition.Long ? p.Quantity : -p.Quantity;
                lock (c.Orders)
                    foreach (var o in c.Orders)
                    {
                        if (o == null || o.Instrument == null || Order.IsTerminalState(o.OrderState)) continue;
                        if (o.OrderType != OrderType.StopMarket && o.OrderType != OrderType.StopLimit) continue;
                        (o.IsShort ? r.StopsDeVenda : r.StopsDeCompra)
                            .Add(new KeyValuePair<string, double>(Chave(c.Name, o.Instrument), o.StopPrice));
                    }
                lista.Add(r);
            }
            return lista;
        }

        private static DateTime ParaUtc(DateTime t)
        {
            if (t.Kind == DateTimeKind.Utc) return t;
            return TimeZoneInfo.ConvertTimeToUtc(DateTime.SpecifyKind(t, DateTimeKind.Unspecified), NinjaTrader.Core.Globals.GeneralOptions.TimeZoneInfo);
        }

        private void Ciclo(object estado)
        {
            if (Interlocked.Exchange(ref _aCorrer, 1) == 1) return;
            try
            {
                if (_codigo.Length > 0)
                {
                    var contas = Fotografar();
                    bool mudou = false;
                    foreach (var r in contas) mudou |= Atualizar(r);
                    if (mudou) GuardarEstado();
                    Enviar(contas);
                }
            }
            catch (Exception e) { _estado = "erro: " + e.Message; }
            finally { Interlocked.Exchange(ref _aCorrer, 0); Mostrar(); }
        }

        /// <summary>Passa as execuções novas de uma conta para os livros.</summary>
        private bool Atualizar(Retrato r)
        {
            bool mudou = false;
            var agora = DateTime.UtcNow;
            lock (_trinco)
            {
                var novas = new Dictionary<string, List<Execution>>();
                foreach (var x in r.Execucoes)
                {
                    if (string.IsNullOrEmpty(x.ExecutionId) || _vistas.ContainsKey(r.Nome + "|" + x.ExecutionId)) continue;
                    var k = Chave(r.Nome, x.Instrument);
                    if (!novas.ContainsKey(k)) novas[k] = new List<Execution>();
                    novas[k].Add(x);
                }

                bool primeira = _semeadas.Add(r.Nome);
                var chaves = new HashSet<string>(novas.Keys.Concat(r.Posicoes.Keys)
                    .Concat(_livros.Where(l => l.Value.Conta == r.Nome).Select(l => l.Key)));
                foreach (var k in chaves)
                {
                    List<Execution> xs;
                    if (!novas.TryGetValue(k, out xs)) xs = new List<Execution>();
                    Livro livro;
                    if (!_livros.TryGetValue(k, out livro))
                        _livros[k] = livro = new Livro { Conta = r.Nome, Instrumento = k.Substring(r.Nome.Length + 1), Ativo = "" };
                    if (xs.Count > 0)
                    {
                        livro.Ativo = xs[0].Instrument.MasterInstrument.Name;
                        livro.ValorPonto = xs[0].Instrument.MasterInstrument.PointValue;
                    }
                    int real;
                    r.Posicoes.TryGetValue(k, out real);

                    // No primeiro ciclo, o que faltar à conta aconteceu antes destas execuções.
                    if (primeira)
                    {
                        int falta = real - livro.Net - xs.Sum(x => Lado(x) * x.Quantity);
                        if (falta != 0) { livro.Acertar(falta); mudou = true; }
                    }

                    foreach (var x in xs.OrderBy(x => x.Time).ThenBy(x => x.Id))
                    {
                        var op = livro.Juntar(new Execucao { Id = x.ExecutionId, Utc = ParaUtc(x.Time), Lado = Lado(x),
                            Quantidade = x.Quantity, Preco = x.Price, Comissao = x.Commission + x.Fee });
                        _vistas[r.Nome + "|" + x.ExecutionId] = agora;
                        if (op != null) _porEnviar.Add(op);
                        mudou = true;
                    }

                    // Depois, a conta e o livro têm de bater certo. Só se acerta se a diferença ficar.
                    if (livro.Net == real || xs.Count > 0) _desacertos.Remove(k);
                    else if (!_desacertos.ContainsKey(k)) _desacertos[k] = agora;
                    else if ((agora - _desacertos[k]).TotalSeconds >= DesacertoSegundos)
                    {
                        livro.Acertar(real - livro.Net); _desacertos.Remove(k); mudou = true;
                    }

                    if (livro.Net != 0)
                    {
                        var stops = (livro.Net > 0 ? r.StopsDeVenda : r.StopsDeCompra).Where(s => s.Key == k).Select(s => s.Value).ToList();
                        if (stops.Count > 0)
                        {
                            double antes = livro.StopFinal;
                            // Com vários stops, conta o mais afastado: é o risco da posição inteira.
                            livro.AnotarStop(livro.Net > 0 ? stops.Min() : stops.Max());
                            mudou |= antes != livro.StopFinal;
                        }
                    }
                }
                foreach (var k in _livros.Where(l => l.Value.Net == 0 && !_desacertos.ContainsKey(l.Key)).Select(l => l.Key).ToList()) _livros.Remove(k);
            }
            return mudou;
        }

        private static int Lado(Execution x)
        {
            return x.MarketPosition == MarketPosition.Long ? 1 : x.MarketPosition == MarketPosition.Short ? -1 : 0;
        }

        /* --- O envio ----------------------------------------------------------- */

        private void Enviar(List<Retrato> contas)
        {
            var agora = DateTime.UtcNow;
            if (agora < _proximoEnvio) return;
            List<Operacao> fila;
            lock (_trinco) fila = _porEnviar.ToList();

            if (fila.Count == 0)
            {
                if (contas.Count == 0) { _estado = "à espera de uma conta ligada" + (_comSimulacao ? "" : " (a simulação não está a ser enviada)"); return; }
                // Cada conta manda o seu sinal de vida. Antes só a primeira o mandava, e as outras
                // apareciam no terminal como paradas mesmo com o NinjaTrader aberto.
                bool algum = false;
                foreach (var r in contas)
                {
                    DateTime ultimo;
                    if (_contactoPorConta.TryGetValue(r.Nome, out ultimo) && (agora - ultimo).TotalSeconds < SinalDeVidaSegundos) continue;
                    if (!Pedido(r.Conta, r.Nome, "")) return;
                    algum = true;
                }
                Ligado(algum);
                return;
            }
            foreach (var g in fila.GroupBy(o => o.Conta))
            {
                var ops = g.ToList();
                var retrato = contas.FirstOrDefault(c => c.Nome == g.Key);
                for (int i = 0; i < ops.Count; i += Lote)
                {
                    var lote = ops.Skip(i).Take(Lote).ToList();
                    if (!Pedido(retrato == null ? null : retrato.Conta, g.Key, string.Join(",", lote.Select(Texto.Linha)))) return;
                    lock (_trinco) foreach (var o in lote) _porEnviar.Remove(o);
                    _enviadas += lote.Count;
                    GuardarEstado();
                }
            }
            Ligado(true);
        }

        /// <summary>Um valor da conta (saldo, capital), ou null se a ligação ainda não o deu.</summary>
        private static string Valor(Account conta, AccountItem item)
        {
            if (conta == null) return "null";
            try
            {
                double v = conta.Get(item, conta.Denomination);
                return double.IsNaN(v) || double.IsInfinity(v) ? "null" : Texto.Num(v, 2);
            }
            catch { return "null"; }
        }

        private void Ligado(bool contacto)
        {
            if (contacto) _ultimoContacto = DateTime.UtcNow;
            _estado = "ligado · " + _ultimoContacto.ToLocalTime().ToString("HH:mm") + (_enviadas > 0 ? " · " + _enviadas + " operação(ões) enviadas" : "");
        }

        private bool Pedido(Account conta, string nome, string ops)
        {
            string ligacao = conta != null && conta.Connection != null && conta.Connection.Options != null ? conta.Connection.Options.Name : "";
            var corpo = "{\"plataforma\":\"NinjaTrader\",\"conta\":" + Texto.Json(nome) + ",\"servidor\":\"NinjaTrader\",\"corretora\":" + Texto.Json(ligacao)
                + ",\"moeda\":" + Texto.Json(conta == null || conta.Denomination == Currency.UsDollar ? "USD" : conta.Denomination.ToString())
                // Uma avaliação de mesa não se distingue de uma conta real: só se diz o que se sabe.
                + ",\"tipo\":" + Texto.Json(conta != null && conta.Provider == Provider.Simulator ? "demo" : "")
                + ",\"versao\":\"ninjatrader-1.10\""
                // O saldo e o capital (com o resultado das posições abertas) no momento do envio.
                + ",\"saldo\":" + Valor(conta, AccountItem.CashValue)
                + ",\"capital\":" + Valor(conta, AccountItem.NetLiquidation)
                + ",\"lidoEm\":" + Texto.Json(Texto.Iso(DateTime.UtcNow))
                + ",\"ops\":[" + ops + "]}";
            try
            {
                ServicePointManager.SecurityProtocol |= SecurityProtocolType.Tls12;
                var p = (HttpWebRequest)WebRequest.Create(Url);
                p.Method = "POST"; p.ContentType = "application/json"; p.Timeout = 15000;
                p.Headers.Add("X-Kunanga-Token", _codigo);
                var bytes = Encoding.UTF8.GetBytes(corpo);
                using (var s = p.GetRequestStream()) s.Write(bytes, 0, bytes.Length);
                using (var r = (HttpWebResponse)p.GetResponse())
                using (var l = new StreamReader(r.GetResponseStream(), Encoding.UTF8))
                {
                    // O servidor diz quantas posições recusou e porquê: fica à vista na janela.
                    var txt = l.ReadToEnd();
                    var k = txt.IndexOf("\"ignoradas\":", StringComparison.Ordinal);
                    if (k >= 0 && !txt.Substring(k + 12).TrimStart().StartsWith("0", StringComparison.Ordinal))
                    {
                        _avisoIgnoradas = "o servidor recusou posições de " + nome + ": " + txt;
                    }
                }
                _contactoPorConta[nome ?? ""] = DateTime.UtcNow;
                return true;
            }
            catch (WebException e)
            {
                var r = e.Response as HttpWebResponse;
                if (r == null) { _estado = "sem ligação à internet"; _proximoEnvio = DateTime.UtcNow.AddSeconds(60); return false; }
                using (r)
                using (var l = new StreamReader(r.GetResponseStream(), Encoding.UTF8))
                    _estado = "recusado (" + (int)r.StatusCode + "): " + l.ReadToEnd();
                _proximoEnvio = DateTime.UtcNow.AddSeconds((int)r.StatusCode >= 500 ? 60 : 300);
                return false;
            }
        }

        /* --- Os ficheiros -------------------------------------------------------
           O que está a meio (posições abertas, operações por enviar) fica em
           disco, para não se perder quando o NinjaTrader fecha. */

        private static string Pasta()
        {
            var p = Path.Combine(NinjaTrader.Core.Globals.UserDataDir, "KunangaTerminal");
            Directory.CreateDirectory(p);
            return p;
        }

        private void LerConfiguracao()
        {
            var f = Path.Combine(Pasta(), "config.txt");
            if (!File.Exists(f)) return;
            var l = File.ReadAllLines(f);
            _codigo = l.Length > 0 && Texto.CodigoValido(l[0].Trim()) ? l[0].Trim() : "";
            _comSimulacao = l.Length > 1 && l[1] == "simulacao";
        }

        private void GuardarEstado()
        {
            List<string> l;
            lock (_trinco)
            {
                var limite = DateTime.UtcNow.AddDays(-60);
                foreach (var k in _vistas.Where(v => v.Value < limite).Select(v => v.Key).ToList()) _vistas.Remove(k);
                l = Texto.Escrever(_livros.Values, _porEnviar, _vistas);
            }
            var f = Path.Combine(Pasta(), "estado.txt");
            File.WriteAllLines(f + ".novo", l);
            if (File.Exists(f)) File.Replace(f + ".novo", f, null); else File.Move(f + ".novo", f);
        }

        private void LerEstado()
        {
            var f = Path.Combine(Pasta(), "estado.txt");
            if (!File.Exists(f)) return;
            var livros = new List<Livro>(); var ops = new List<Operacao>(); var vistas = new Dictionary<string, DateTime>();
            try { Texto.Ler(File.ReadAllLines(f), livros, ops, vistas); }
            catch (Exception) { File.Copy(f, f + ".estragado", true); return; }
            lock (_trinco)
            {
                foreach (var b in livros) _livros[b.Conta + "|" + b.Instrumento] = b;
                _porEnviar.AddRange(ops);
                foreach (var v in vistas) _vistas[v.Key] = v.Value;
            }
        }

        /* --- O menu e a janela -------------------------------------------------- */

        protected override void OnWindowCreated(Window window)
        {
            var cc = window as ControlCenter;
            if (cc == null) return;
            _menuPai = cc.FindFirst("ControlCenterMenuItemTools") as NTMenuItem;
            if (_menuPai == null) return;
            _menu = new NTMenuItem { Header = "Kunanga Terminal", Style = Application.Current.TryFindResource("MainMenuItem") as Style };
            _menu.Click += AbrirJanela;
            _menuPai.Items.Add(_menu);
        }

        protected override void OnWindowDestroyed(Window window)
        {
            if (_menu == null || !(window is ControlCenter)) return;
            if (_menuPai != null && _menuPai.Items.Contains(_menu)) _menuPai.Items.Remove(_menu);
            _menu.Click -= AbrirJanela;
            _menu = null;
        }

        private void AbrirJanela(object sender, RoutedEventArgs e)
        {
            if (_janela != null) { _janela.Activate(); return; }
            var pilha = new StackPanel { Margin = new Thickness(18) };
            pilha.Children.Add(new TextBlock { Text = "Código de ligação (gera-o em Ligar conta, no Kunanga Terminal)", Margin = new Thickness(0, 0, 0, 6) });
            var codigo = new TextBox { Text = _codigo, Padding = new Thickness(6) };
            pilha.Children.Add(codigo);
            var simulacao = new CheckBox { Content = "Enviar também a conta de simulação (Sim101)", IsChecked = _comSimulacao, Margin = new Thickness(0, 12, 0, 12) };
            pilha.Children.Add(simulacao);
            var guardar = new Button { Content = "Guardar", Padding = new Thickness(18, 6, 18, 6), HorizontalAlignment = HorizontalAlignment.Left };
            pilha.Children.Add(guardar);
            _txtEstado = new TextBlock { Text = "Estado: " + _estado, TextWrapping = TextWrapping.Wrap, Margin = new Thickness(0, 14, 0, 0) };
            pilha.Children.Add(_txtEstado);
            pilha.Children.Add(new TextBlock { Text = "Só lê as tuas contas: não abre, não fecha e não altera ordens.",
                Margin = new Thickness(0, 8, 0, 0), Opacity = 0.7, TextWrapping = TextWrapping.Wrap });

            guardar.Click += (s, a) =>
            {
                var c = codigo.Text.Trim();
                if (!Texto.CodigoValido(c)) { _txtEstado.Text = "Esse código não está completo. Começa por kt_ e tem 67 caracteres."; return; }
                _codigo = c;
                _comSimulacao = simulacao.IsChecked == true;
                File.WriteAllLines(Path.Combine(Pasta(), "config.txt"), new[] { _codigo, _comSimulacao ? "simulacao" : "" });
                _proximoEnvio = DateTime.MinValue; _ultimoContacto = DateTime.MinValue;
                _contactoPorConta.Clear(); _avisoIgnoradas = "";
                _estado = "a ligar (demora até meio minuto)";
                _txtEstado.Text = "Estado: " + _estado;
                Acordar();
            };
            _janela = new Window { Title = "Kunanga Terminal", Width = 520, SizeToContent = SizeToContent.Height, Content = pilha,
                ResizeMode = ResizeMode.NoResize, WindowStartupLocation = WindowStartupLocation.CenterScreen };
            _janela.Closed += (s, a) => { _janela = null; _txtEstado = null; };
            _janela.Show();
        }

        private void Mostrar()
        {
            var j = _janela;
            if (j == null) return;
            var aviso = _avisoIgnoradas;
            j.Dispatcher.InvokeAsync(() => { if (_txtEstado != null) _txtEstado.Text = "Estado: " + _estado + (aviso != "" ? "\n" + aviso : ""); });
        }
    }
}
