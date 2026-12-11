import { useMemo, useState } from "react";
import "./App.css";

const SUITS = ["♠", "♥", "♦", "♣"];
const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
const money = (amount) => `$${amount.toFixed(2).replace(/\.00$/, "")}`;

function makeShoe() {
  return Array.from({ length: 6 }, (_, deck) =>
    SUITS.flatMap((suit) => RANKS.map((rank, index) => ({
      id: `${deck}-${suit}-${rank}`,
      suit,
      rank,
      value: index === 0 ? 11 : Math.min(index + 1, 10),
      color: suit === "♥" || suit === "♦" ? "red" : "black",
    }))),
  ).flat().sort(() => Math.random() - 0.5);
}

function handValue(cards) {
  const rawTotal = cards.reduce((sum, card) => sum + card.value, 0);
  let aces = cards.filter((card) => card.rank === "A").length;
  let total = rawTotal;
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }
  const allAcesLow = rawTotal - cards.filter((card) => card.rank === "A").length * 10;
  return { total, soft: total <= 21 && allAcesLow < total };
}

function newHand(cards, bet, fromSplit = false, splitAces = false) {
  return { cards, bet, fromSplit, splitAces, stood: false, outcome: "", note: "" };
}

function PlayingCard({ card, hidden = false }) {
  if (hidden) return <div className="playing-card card-back"><span>♠</span></div>;
  return <div className={`playing-card ${card.color}`}><span>{card.rank}</span><span className="card-suit">{card.suit}</span></div>;
}

function App() {
  const [shoe, setShoe] = useState(() => makeShoe());
  const [bankroll, setBankroll] = useState(1000);
  const [betSize, setBetSize] = useState(25);
  const [dealer, setDealer] = useState([]);
  const [hands, setHands] = useState([]);
  const [activeHand, setActiveHand] = useState(0);
  const [phase, setPhase] = useState("ready");
  const [insuranceBet, setInsuranceBet] = useState(0);
  const [message, setMessage] = useState("Place your bet to start a hand.");
  const [roundNumber, setRoundNumber] = useState(0);

  const current = hands[activeHand];
  const dealerScore = useMemo(() => handValue(dealer), [dealer]);
  const activeScore = current ? handValue(current.cards) : null;

  function draw(fromShoe) {
    let nextShoe = fromShoe;
    if (nextShoe.length < 20) nextShoe = makeShoe();
    return [nextShoe[0], nextShoe.slice(1)];
  }

  function startRound() {
    if (bankroll < betSize) return;
    let cardsShoe = shoe.length < 20 ? makeShoe() : shoe;
    let playerCards = [];
    let dealerCards = [];
    for (let i = 0; i < 2; i += 1) {
      let drawn;
      [drawn, cardsShoe] = draw(cardsShoe); playerCards.push(drawn);
      [drawn, cardsShoe] = draw(cardsShoe); dealerCards.push(drawn);
    }
    setShoe(cardsShoe);
    setBankroll((value) => value - betSize);
    setDealer(dealerCards);
    setHands([newHand(playerCards, betSize)]);
    setActiveHand(0);
    setInsuranceBet(0);
    setRoundNumber((value) => value + 1);
    const playerNatural = handValue(playerCards).total === 21;
    const dealerNatural = handValue(dealerCards).total === 21;
    if (dealerCards[0].rank === "A") {
      setPhase("insurance");
      setMessage("Dealer shows an ace. Take insurance or decline.");
    } else {
      resolvePeekAndStart(playerCards, dealerCards, dealerNatural, playerNatural);
    }
  }

  function resolvePeekAndStart(playerCards, dealerCards, dealerNatural, playerNatural) {
    if (dealerNatural) {
      setPhase("roundover");
      if (playerNatural) {
        setBankroll((value) => value + betSize);
        setHands([newHand(playerCards, betSize, false, false)]);
        setMessage("Both you and the dealer have blackjack. Push.");
      } else {
        setHands([{ ...newHand(playerCards, betSize), outcome: "Dealer blackjack", note: "Lose" }]);
        setMessage("Dealer has blackjack. The hand is over.");
      }
      return;
    }
    if (playerNatural) {
      setBankroll((value) => value + betSize * 2.5);
      setHands([{ ...newHand(playerCards, betSize), outcome: "Blackjack", note: "+3:2" }]);
      setPhase("roundover");
      setMessage("Blackjack pays 3:2.");
      return;
    }
    setPhase("playing");
    setMessage("Your turn. Choose an action.");
  }

  function insurance(take) {
    const stake = take ? Math.min(betSize / 2, bankroll) : 0;
    if (stake) setBankroll((value) => value - stake);
    setInsuranceBet(stake);
    const playerCards = hands[0].cards;
    const dealerNatural = handValue(dealer).total === 21;
    const playerNatural = handValue(playerCards).total === 21;
    if (dealerNatural) {
      let credit = stake * 3;
      if (playerNatural) credit += betSize;
      setBankroll((value) => value + credit);
      setHands([{ ...newHand(playerCards, betSize), outcome: playerNatural ? "Push" : "Dealer blackjack", note: playerNatural ? "Push" : "Lose" }]);
      setPhase("roundover");
      setMessage(playerNatural ? "Dealer blackjack. Your blackjack pushes." : "Dealer blackjack. Insurance pays 2:1.");
      return;
    }
    if (playerNatural) {
      setBankroll((value) => value + betSize * 2.5);
      setHands([{ ...newHand(playerCards, betSize), outcome: "Blackjack", note: "+3:2" }]);
      setPhase("roundover");
      setMessage("No dealer blackjack. Your blackjack pays 3:2.");
    } else {
      setPhase("playing");
      setMessage(take ? "No dealer blackjack. Insurance is lost; your turn." : "No dealer blackjack. Your turn.");
    }
  }

  function finishPlayerHands(nextHands, nextShoe) {
    const firstOpen = nextHands.findIndex((hand) => !hand.stood && !hand.outcome);
    setHands(nextHands);
    setShoe(nextShoe);
    if (firstOpen >= 0) {
      setActiveHand(firstOpen);
      setMessage(`Play hand ${firstOpen + 1}.`);
    } else if (nextHands.every((hand) => hand.outcome === "Surrender" || handValue(hand.cards).total > 21)) {
      setHands(nextHands.map((hand) => hand.outcome ? hand : { ...hand, outcome: "Bust", note: "Lose" }));
      setShoe(nextShoe);
      setPhase("roundover");
      setMessage("All hands are over. The dealer does not need to draw.");
    } else {
      playDealer(nextHands, nextShoe);
    }
  }

  function hit() {
    let nextShoe = shoe;
    let card;
    [card, nextShoe] = draw(nextShoe);
    const nextHands = hands.map((hand, index) => index === activeHand ? { ...hand, cards: [...hand.cards, card] } : hand);
    const score = handValue(nextHands[activeHand].cards).total;
    if (score >= 21) {
      nextHands[activeHand].stood = true;
      nextHands[activeHand].note = score > 21 ? "Bust" : "21";
      finishPlayerHands(nextHands, nextShoe);
    } else {
      setHands(nextHands); setShoe(nextShoe); setMessage("Your turn. Choose an action.");
    }
  }

  function stand() {
    const nextHands = hands.map((hand, index) => index === activeHand ? { ...hand, stood: true } : hand);
    finishPlayerHands(nextHands, shoe);
  }

  function doubleDown() {
    if (bankroll < current.bet) return;
    let nextShoe = shoe;
    let card;
    [card, nextShoe] = draw(nextShoe);
    const nextHands = hands.map((hand, index) => index === activeHand ? { ...hand, bet: hand.bet * 2, cards: [...hand.cards, card], stood: true, note: "Doubled" } : hand);
    setBankroll((value) => value - current.bet);
    finishPlayerHands(nextHands, nextShoe);
  }

  function split() {
    if (bankroll < current.bet) return;
    const hand = current;
    const isAceSplit = hand.cards[0].rank === "A";
    let nextShoe = shoe;
    let cardOne; let cardTwo;
    [cardOne, nextShoe] = draw(nextShoe); [cardTwo, nextShoe] = draw(nextShoe);
    const first = newHand([hand.cards[0], cardOne], hand.bet, true, isAceSplit);
    const second = newHand([hand.cards[1], cardTwo], hand.bet, true, isAceSplit);
    const nextHands = [...hands.slice(0, activeHand), first, second, ...hands.slice(activeHand + 1)];
    setBankroll((value) => value - hand.bet);
    setShoe(nextShoe);
    setHands(nextHands);
    if (isAceSplit) {
      nextHands[activeHand].stood = true;
      nextHands[activeHand + 1].stood = true;
      finishPlayerHands(nextHands, nextShoe);
      return;
    }
    setActiveHand(activeHand);
    setMessage("Hand split. Play the first hand.");
  }

  function surrender() {
    const nextHands = hands.map((hand, index) => index === activeHand ? { ...hand, stood: true, outcome: "Surrender", note: "Half returned" } : hand);
    setBankroll((value) => value + current.bet / 2);
    finishPlayerHands(nextHands, shoe);
  }

  function playDealer(startHands, startShoe) {
    let nextDealer = [...dealer];
    let nextShoe = startShoe;
    while (handValue(nextDealer).total < 17) {
      let card; [card, nextShoe] = draw(nextShoe); nextDealer.push(card);
    }
    setDealer(nextDealer);
    const dealerTotal = handValue(nextDealer).total;
    let credit = 0;
    const settled = startHands.map((hand) => {
      const total = handValue(hand.cards).total;
      if (hand.outcome === "Surrender") return hand;
      if (total > 21) return { ...hand, outcome: "Bust", note: "Lose" };
      if (dealerTotal > 21 || total > dealerTotal) { credit += hand.bet * 2; return { ...hand, outcome: "Win", note: "+1:1" }; }
      if (total === dealerTotal) { credit += hand.bet; return { ...hand, outcome: "Push", note: "Push" }; }
      return { ...hand, outcome: "Dealer wins", note: "Lose" };
    });
    setBankroll((value) => value + credit);
    setHands(settled);
    setShoe(nextShoe);
    setPhase("roundover");
    setMessage(dealerTotal > 21 ? "Dealer busts. Winning hands paid 1:1." : "Round complete.");
  }

  const canSplit = phase === "playing" && current?.cards.length === 2 && current.cards[0].rank === current.cards[1].rank && bankroll >= current.bet && !current.splitAces;
  const canAct = phase === "playing" && current && !current.stood;

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#top"><span className="brand-mark">♠</span><span>BLACKJACK <b>LAB</b></span></a>
        <div className="table-rules"><span>6 DECKS</span><i /> <span>3:2 BLACKJACK</span><i /> <span>STAND ON SOFT 17</span></div>
        <div className="bankroll"><span>BANKROLL</span><strong>{money(bankroll)}</strong></div>
      </header>

      <div className="layout">
        <section className="game-column">
          <div className="table-head"><div><span className="eyebrow">TABLE 01 · CLASSIC</span><h1>Blackjack</h1></div><span className="round-tag">ROUND {String(roundNumber).padStart(3, "0")}</span></div>
          <section className="felt" aria-label="Blackjack table">
            <div className="table-arc" />
            <div className="dealer-area">
              <div className="seat-label"><span>DEALER</span><span>{phase === "playing" || phase === "insurance" ? "HOLE CARD" : dealer.length ? "STANDS ON SOFT 17" : ""}</span></div>
              <div className="cards-row dealer-cards">{dealer.map((card, index) => <PlayingCard key={card.id} card={card} hidden={index === 1 && (phase === "playing" || phase === "insurance")} />)}</div>
              {dealer.length > 0 && <div className="score-chip">{phase === "playing" || phase === "insurance" ? "?" : dealerScore.total}{dealerScore.soft && phase !== "playing" && phase !== "insurance" ? " · SOFT" : ""}</div>}
            </div>
            <div className="table-divider"><span>♣</span></div>
            <div className="player-area">
              {hands.length > 0 ? <div className="player-hands">{hands.map((hand, index) => {
                const score = handValue(hand.cards);
                return <div className={`player-hand ${index === activeHand && phase === "playing" ? "active" : ""}`} key={`hand-${index}`}>
                  <div className="cards-row">{hand.cards.map((card) => <PlayingCard key={card.id} card={card} />)}</div>
                  <div className="hand-meta"><span>{hands.length > 1 ? `HAND ${index + 1}` : "YOU"} · {money(hand.bet)}</span><strong>{score.total}{score.soft ? " · SOFT" : ""}</strong></div>
                  {hand.outcome && <span className={`outcome ${hand.note === "Lose" ? "loss" : ""}`}>{hand.outcome} <small>{hand.note}</small></span>}
                </div>;
              })}</div> : <div className="empty-seat"><span className="seat-icon">♠</span><span>YOUR SEAT</span></div>}
            </div>
            {phase === "insurance" && <div className="table-prompt"><strong>Insurance?</strong><span>Protect your hand against dealer blackjack.</span></div>}
          </section>

          <div className="action-panel">
            <div className="action-message"><span className={`live-dot ${phase === "roundover" ? "muted" : ""}`} /><span>{message}</span></div>
            {phase === "ready" || phase === "roundover" ? <div className="bet-controls">
              <div className="bet-picker"><span className="control-label">YOUR BET</span><button aria-label="Decrease bet" disabled={betSize <= 5} onClick={() => setBetSize((value) => Math.max(5, value - 5))}>−</button><strong>{money(betSize)}</strong><button aria-label="Increase bet" disabled={betSize >= bankroll} onClick={() => setBetSize((value) => Math.min(bankroll, value + 5))}>+</button></div>
              <button className="primary-button" disabled={bankroll < betSize} onClick={startRound}>DEAL <span>→</span></button>
            </div> : phase === "insurance" ? <div className="action-buttons"><button className="secondary-button" onClick={() => insurance(false)}>NO INSURANCE</button><button className="primary-button" onClick={() => insurance(true)} disabled={bankroll < betSize / 2}>INSURE {money(Math.min(betSize / 2, bankroll))}</button></div> : <div className="action-buttons">
              <button disabled={!canAct} onClick={hit}>HIT <kbd>H</kbd></button><button disabled={!canAct} onClick={stand}>STAND <kbd>S</kbd></button><button disabled={!canAct || current.cards.length !== 2 || bankroll < current.bet} onClick={doubleDown}>DOUBLE <kbd>D</kbd></button><button disabled={!canSplit} onClick={split}>SPLIT</button><button disabled={!canAct || current.cards.length !== 2 || current.fromSplit} onClick={surrender}>SURRENDER</button>
            </div>}
          </div>
        </section>

        <aside className="side-panel">
          <div className="panel-title"><div><span className="eyebrow">SESSION</span><h2>Table details</h2></div><span className="online"><i /> LIVE</span></div>
          <div className="metric-card"><span>SHOE REMAINING</span><div className="shoe-metric"><strong>{Math.floor(shoe.length / 52)}</strong><span>decks<br />in play</span></div><div className="shoe-track"><i style={{ width: `${(shoe.length / 312) * 100}%` }} /></div><small>{shoe.length} cards · reshuffles below 20 cards</small></div>
          <div className="stats-card"><div className="card-heading"><span>ROUND SUMMARY</span><span className="summary-count">{roundNumber} PLAYED</span></div><div className="stat-line"><span>Current wager</span><strong>{phase === "ready" || phase === "roundover" ? money(betSize) : money(hands.reduce((sum, hand) => sum + hand.bet, 0))}</strong></div><div className="stat-line"><span>Hands this round</span><strong>{hands.length || "—"}</strong></div><div className="stat-line"><span>Insurance</span><strong>{insuranceBet ? money(insuranceBet) : "—"}</strong></div><div className="stat-line"><span>Dealer rule</span><strong>Stand on soft 17</strong></div></div>
          <div className="rules-card"><div className="card-heading">HOUSE RULES <span>ⓘ</span></div><ul><li><span>Blackjack payout</span><strong>3:2</strong></li><li><span>Double down</span><strong>Any first 2 cards</strong></li><li><span>Double after split</span><strong>Allowed</strong></li><li><span>Splitting</span><strong>Resplit except aces</strong></li><li><span>Split aces</span><strong>One card each</strong></li><li><span>Insurance & surrender</span><strong>Available</strong></li></ul></div>
          <div className="tip-card"><span>♢</span><p>Every decision changes the odds. Play a few hands to get started.</p></div>
        </aside>
      </div>
      <footer><span>BLACKJACK LAB</span><span>BUILT FOR BETTER DECISIONS</span><span>♠ &nbsp; ♥ &nbsp; ♦ &nbsp; ♣</span></footer>
    </main>
  );
}

export default App;
