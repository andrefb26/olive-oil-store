---
title: Política de Privacidade
eyebrow: Proteção de dados
subtitulo: Que dados recolhemos, para quê, durante quanto tempo e quais são os seus direitos.
description: Política de privacidade do Lagar Exemplo, nos termos do RGPD.
---

Esta política explica como tratamos os dados pessoais de quem visita este site,
cria conta ou faz uma encomenda, nos termos do Regulamento (UE) 2016/679 (RGPD) e
da Lei n.º 58/2019.

## Quem é o responsável pelo tratamento

{{ site.empresa.designacao }}, com sede em {{ site.morada.rua }},
{{ site.morada.codigoPostal }} {{ site.morada.localidade }}, NIF {{ site.empresa.nif }}.
Para qualquer questão sobre dados pessoais: {{ site.email }}.
**[SUBSTITUIR POR DADOS REAIS]**

## Que dados recolhemos

| Categoria | Dados | Quando |
|---|---|---|
| Conta | Nome, email, palavra-passe (guardada apenas em resumo criptográfico) | Ao registar-se |
| Perfil | Telefone, morada, código postal, localidade | Se os preencher |
| Encomendas | Artigos, quantidades, preços, método de entrega, morada de entrega, notas | Ao encomendar |
| Pagamento | Identificador da transação, estado, montante e os últimos dígitos do meio de pagamento | Ao pagar |
| Sessão | Endereço IP e identificação do navegador associados a cada sessão iniciada | Ao iniciar sessão |

**Nunca recebemos nem guardamos o número completo do seu cartão.** O pagamento é
processado inteiramente nas páginas da Stripe — ver «Subcontratantes».

## Para quê e com que fundamento

- **Executar o contrato** (artigo 6.º, n.º 1, alínea b): gerir a sua conta, processar
  e entregar a encomenda, cobrar e emitir fatura, dar apoio ao cliente.
- **Cumprir obrigações legais** (alínea c): faturação, contabilidade e obrigações
  fiscais.
- **Interesse legítimo** (alínea f): segurança do site, prevenção de fraude e de
  acessos indevidos — é por isso que registamos o IP e o navegador de cada sessão.

Não fazemos decisões automatizadas com efeitos jurídicos nem definição de perfis.

## Subcontratantes e destinatários

- **Stripe Payments Europe, Ltd.** — processamento de pagamentos.
- **Prestador de alojamento do site e da base de dados.** **[SUBSTITUIR POR DADOS REAIS]**
- **Transportadora**, quando escolhe entrega ao domicílio: recebe o nome, a morada e
  o telefone necessários à entrega. **[SUBSTITUIR POR DADOS REAIS]**
- **Autoridades públicas**, quando a lei o exija.

Não vendemos nem cedemos dados pessoais para fins de marketing de terceiros.

## Transferências para fora do Espaço Económico Europeu

Os nossos subcontratantes tratam os dados no EEE. Quando existir alguma transferência
para país terceiro, é feita ao abrigo de decisão de adequação ou de cláusulas
contratuais-tipo da Comissão Europeia. **[A CONFIRMAR POR ADVOGADO]**

## Durante quanto tempo guardamos os dados

- **Conta:** enquanto a mantiver ativa e até 12 meses depois de a apagar.
- **Encomendas e faturação:** 10 anos, por imposição fiscal.
- **Sessões e tokens de recuperação de palavra-passe:** eliminados após expirarem.
- **Registos de segurança e de auditoria:** 2 anos.

## Os seus direitos

Pode pedir-nos, a qualquer momento, o acesso aos seus dados, a sua retificação, o
apagamento, a limitação ou a oposição ao tratamento, e a portabilidade. Basta
escrever para {{ site.email }}; podemos pedir-lhe prova de identidade antes de
responder. Tem também o direito de apresentar reclamação à Comissão Nacional de
Proteção de Dados (CNPD, [www.cnpd.pt](https://www.cnpd.pt)).

Note que apagar a conta não elimina as faturas já emitidas — essas têm de ser
conservadas pelo prazo legal.

## Segurança

O site funciona exclusivamente sobre HTTPS. As palavras-passe são guardadas com
`bcrypt` e nunca em texto simples. As sessões usam identificadores aleatórios,
guardados em resumo criptográfico, em cookies inacessíveis a JavaScript, e são
invalidadas quando muda a palavra-passe ou as permissões da conta.

## Cookies

Ver a [Política de Cookies](/politica-de-cookies/).

## Alterações

Publicaremos aqui qualquer alteração a esta política.
