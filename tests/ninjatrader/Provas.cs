// Provas do robô do NinjaTrader: o livro que junta execuções em posições.
// Corre com tests/ninjatrader/correr.ps1 (precisa do NinjaTrader 8 instalado).
using System;
using System.Collections.Generic;
using KT = NinjaTrader.NinjaScript.AddOns.KunangaTerminal;

static class Provas
{
    static int falhas, total, n;
    static readonly DateTime t0 = new DateTime(2026, 12, 1, 14, 30, 0, DateTimeKind.Utc);

    static void Igual(string nome, object obtido, object esperado)
    {
        total++;
        if (Equals(obtido, esperado)) return;
        falhas++; Console.WriteLine("FALHOU " + nome + ": " + obtido + " em vez de " + esperado);
    }
    static KT.Execucao X(int lado, int q, double preco, double com = 0)
    {
        n++;
        return new KT.Execucao { Id = "e" + n, Utc = t0.AddMinutes(n), Lado = lado, Quantidade = q, Preco = preco, Comissao = com };
    }
    static KT.Livro NQ()
    {
        n = 0;
        return new KT.Livro { Conta = "APEX-1", Instrumento = "NQ 12-26", Ativo = "NQ", ValorPonto = 20 };
    }

    static int Main()
    {
        // Compra simples, com comissão e um stop que foi mexido.
        var l = NQ();
        Igual("abrir não fecha nada", l.Juntar(X(1, 1, 21000, 2)), null);
        l.AnotarStop(20990); l.AnotarStop(21000);
        var o = l.Juntar(X(-1, 1, 21010, 2));
        Igual("direção", o.Direcao, "Compra"); Igual("lucro", o.Lucro, 196.0); Igual("comissão", o.Comissao, -4.0);
        Igual("stop inicial", o.StopInicial, 20990.0); Igual("stop final", o.StopFinal, 21000.0); Igual("ticket", o.Ticket, "e1");
        Igual("livro limpo", l.Net + l.Pernas.Count + l.StopInicial, 0.0);

        // Venda com reforço e duas saídas parciais: uma operação só.
        l = NQ(); l.Juntar(X(-1, 2, 21000)); l.Juntar(X(-1, 2, 21020));
        Igual("parcial", l.Juntar(X(1, 1, 20990)), null);
        o = l.Juntar(X(1, 3, 20980));
        Igual("venda", o.Direcao, "Venda"); Igual("volume", o.Volume, 4); Igual("entrada média", o.Entrada, 21010.0);
        Igual("saída média", o.Saida, 20982.5); Igual("lucro da venda", o.Lucro, 2200.0);

        // Inverter: fecha a compra e abre a venda com o resto; a comissão divide-se.
        l = NQ(); l.Juntar(X(1, 1, 21000));
        o = l.Juntar(X(-1, 3, 21010, 6));
        Igual("inversão fecha 1", o.Volume, 1); Igual("comissão da parte", o.Comissao, -2.0); Igual("sobra vendida", l.Net, -2);
        o = l.Juntar(X(1, 2, 21000));
        Igual("segunda operação", o.Direcao + " " + o.Volume, "Venda 2"); Igual("lucro da segunda", o.Lucro, 396.0); Igual("ticket novo", o.Ticket, "e2");
        Igual("json", KT.Texto.Linha(o), "{\"ticket\":\"e2\",\"ativo\":\"NQ\",\"direcao\":\"Venda\",\"volume\":2,\"abertura\":\"2026-12-01T14:32:00Z\","
            + "\"fecho\":\"2026-12-01T14:33:00Z\",\"precoEntrada\":21010,\"precoSaida\":21000,\"slInicial\":null,\"slFinal\":null,\"tp\":null,"
            + "\"lucro\":396,\"comissao\":-4,\"swap\":0,\"mfe\":null,\"mae\":null}");

        // Instalado com uma posição aberta: essa não segue, a seguinte sim.
        l = NQ(); l.Acertar(2);
        Igual("posição a meio não segue", l.Juntar(X(-1, 2, 21000)), null);
        l.Juntar(X(1, 1, 21000));
        Igual("a seguinte segue", l.Juntar(X(-1, 1, 21001)).Lucro, 20.0);

        // Fechou com o NinjaTrader desligado: o livro acerta sem inventar a saída.
        l = NQ(); l.Juntar(X(1, 2, 21000)); l.Acertar(-2);
        Igual("acerto a zero", l.Net + l.Pernas.Count, 0); Igual("já não está incompleto", l.Incompleto, false);

        // Guardar e voltar a ler dá o mesmo, e a posição continua de onde estava.
        l = NQ(); l.Juntar(X(1, 3, 21000.25, 1.5)); l.AnotarStop(20980.75);
        var livros = new List<KT.Livro>(); var ops = new List<KT.Operacao>(); var vistas = new Dictionary<string, DateTime>();
        var linhas = KT.Texto.Escrever(new[] { l }, new[] { o }, new Dictionary<string, DateTime> { { "APEX-1|e1", t0 } });
        KT.Texto.Ler(linhas, livros, ops, vistas);
        Igual("ida e volta", string.Join("\n", KT.Texto.Escrever(livros, ops, vistas)), string.Join("\n", linhas));
        Igual("continua a posição", livros[0].Juntar(X(-1, 3, 21001.25, 1.5)).Lucro, 57.0);

        Igual("ticket longo cabe", KT.Livro.Curto(new string('a', 60)).Length, 30);
        Igual("tickets longos diferentes", KT.Livro.Curto(new string('a', 60)) == KT.Livro.Curto(new string('a', 59) + "b"), false);
        Igual("código bom", KT.Texto.CodigoValido("kt_" + new string('0', 64)), true);
        Igual("código curto", KT.Texto.CodigoValido("kt_abc"), false);

        Console.WriteLine(total + " provas, " + falhas + " falhas");
        return falhas;
    }
}
