"use client";
import { useEffect, useState } from "react";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { parseEther, formatEther } from "viem";
import { ConnectButton } from "./ConnectButton";

const ADDR = (process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || "0x0") as `0x${string}`;
const ABI = [
  { name: "create", type: "function", stateMutability: "nonpayable", inputs: [{ name: "title", type: "string" }, { name: "desc", type: "string" }, { name: "goal", type: "uint256" }, { name: "durationDays", type: "uint256" }], outputs: [] },
  { name: "contribute", type: "function", stateMutability: "payable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "withdraw", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "refund", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "getCampaign", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "tuple", components: [{ name: "creator", type: "address" }, { name: "title", type: "string" }, { name: "description", type: "string" }, { name: "goal", type: "uint256" }, { name: "raised", type: "uint256" }, { name: "deadline", type: "uint256" }, { name: "withdrawn", type: "bool" }, { name: "createdAt", type: "uint256" }] }] },
  { name: "getContribution", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }, { name: "user", type: "address" }], outputs: [{ type: "uint256" }] },
  { name: "totalCampaigns", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
] as const;

const fmt = (a: string) => `${a.slice(0,6)}...${a.slice(-4)}`;

export default function App() {
  const { address, isConnected } = useAccount();
  const [tab, setTab] = useState<"browse"|"create">("browse");
  const [viewId, setViewId] = useState("0");
  const [contribAmt, setContribAmt] = useState("1");
  const [form, setForm] = useState({ title: "", desc: "", goal: "100", days: "30" });

  const { data: total, refetch: refetchTotal } = useReadContract({ address: ADDR, abi: ABI, functionName: "totalCampaigns" });
  const { data: campaign, refetch: refetchCampaign } = useReadContract({ address: ADDR, abi: ABI, functionName: "getCampaign", args: [BigInt(viewId || "0")] });
  const { data: myContrib, refetch: refetchContrib } = useReadContract({ address: ADDR, abi: ABI, functionName: "getContribution", args: campaign && address ? [BigInt(viewId), address] : undefined, query: { enabled: !!campaign && !!address } });

  const { writeContract, data: txHash, isPending, reset } = useWriteContract();
  const { isSuccess, isLoading: isConfirming } = useWaitForTransactionReceipt({ hash: txHash, query: { enabled: !!txHash } });

  useEffect(() => {
    if (!isSuccess) return;
    refetchTotal(); refetchCampaign(); refetchContrib();
    setForm({ title: "", desc: "", goal: "100", days: "30" }); reset(); setTab("browse");
  }, [isSuccess]); // eslint-disable-line

  const busy = isPending || isConfirming;
  const now = BigInt(Math.floor(Date.now() / 1000));
  const active = campaign && campaign.deadline > now;
  const goalMet = campaign && campaign.raised >= campaign.goal;
  const ended = campaign && campaign.deadline <= now;
  const progress = campaign ? Math.min(100, Number(campaign.raised * BigInt(100) / campaign.goal)) : 0;

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col">
      <header className="border-b border-gray-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-2xl">🚀</span>
          <span className="font-bold text-lg">Arc Pledge</span>
          <span className="text-xs bg-purple-500/20 text-purple-400 border border-purple-500/30 px-2 py-0.5 rounded-full">{total?.toString() ?? "0"} campaigns</span>
        </div>
        <ConnectButton />
      </header>

      <main className="flex-1 max-w-xl mx-auto w-full px-4 py-8 space-y-6">
        <div className="text-center space-y-1">
          <h1 className="text-4xl font-extrabold bg-gradient-to-br from-purple-400 to-pink-500 bg-clip-text text-transparent">Crowdfund 🚀</h1>
          <p className="text-gray-400 text-sm">Fund ideas with USDC on Arc Network</p>
        </div>

        {busy && <div className="text-center text-sm text-purple-400 bg-purple-500/10 border border-purple-500/20 rounded-xl py-3 animate-pulse">{isPending ? "Confirm in wallet..." : "Processing..."}</div>}

        <div className="flex gap-2">
          {(["browse","create"] as const).map(t => (
            <button key={t} onClick={() => setTab(t)} className={`flex-1 py-2 rounded-xl text-sm font-semibold capitalize transition-all ${tab===t?"bg-purple-500 text-white":"bg-gray-800 text-gray-400 hover:bg-gray-700"}`}>{t}</button>
          ))}
        </div>

        {tab === "create" && (
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
            {[["title","Campaign Title","Bring clean water to..."],["desc","Description","We want to..."],["goal","Goal (USDC)","100"],["days","Duration (days)","30"]].map(([k,label,ph]) => (
              <div key={k} className="space-y-1">
                <label className="text-xs text-gray-500 uppercase tracking-wider">{label}</label>
                <input value={(form as any)[k]} onChange={e => setForm(f => ({...f,[k]:e.target.value}))} placeholder={ph} className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-purple-500" />
              </div>
            ))}
            <button onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "create", args: [form.title, form.desc, parseEther(form.goal||"0"), BigInt(form.days||"1")] })} disabled={!isConnected||busy||!form.title} className="w-full py-3 font-bold rounded-xl bg-gradient-to-r from-purple-500 to-pink-500 text-white hover:opacity-90 disabled:opacity-40 transition-all">
              {busy ? "Creating..." : "Launch Campaign 🚀"}
            </button>
          </div>
        )}

        {tab === "browse" && (
          <div className="space-y-4">
            <input value={viewId} onChange={e => setViewId(e.target.value)} placeholder="Campaign ID" type="number" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-purple-500" />
            {campaign && (
              <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
                <div className="flex justify-between items-start">
                  <div><h3 className="font-bold text-lg">{campaign.title}</h3><p className="text-xs text-gray-500">by {fmt(campaign.creator)}</p></div>
                  <span className={`text-xs px-2 py-1 rounded-full font-semibold ${goalMet?"bg-green-500/20 text-green-400":active?"bg-purple-500/20 text-purple-400":"bg-gray-700 text-gray-400"}`}>{goalMet?"Goal Met ✅":active?"Active":"Ended"}</span>
                </div>
                <p className="text-sm text-gray-400">{campaign.description}</p>
                <div className="space-y-1">
                  <div className="flex justify-between text-sm"><span className="text-gray-400">Raised</span><span className="font-bold text-purple-400">{formatEther(campaign.raised)} / {formatEther(campaign.goal)} USDC</span></div>
                  <div className="h-2 bg-gray-800 rounded-full overflow-hidden"><div className="h-full bg-gradient-to-r from-purple-500 to-pink-500 rounded-full transition-all" style={{ width: `${progress}%` }} /></div>
                  <div className="text-right text-xs text-gray-600">{progress}%</div>
                </div>
                {myContrib && myContrib > 0n && <div className="text-sm text-purple-400 text-center">Your contribution: {formatEther(myContrib)} USDC</div>}
                {active && (
                  <div className="flex gap-2">
                    <input value={contribAmt} onChange={e => setContribAmt(e.target.value)} type="number" className="flex-1 bg-gray-800 border border-gray-700 rounded-xl px-3 py-2 text-sm focus:outline-none" placeholder="USDC" />
                    <button onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "contribute", args: [BigInt(viewId)], value: parseEther(contribAmt||"0") })} disabled={!isConnected||busy} className="px-4 py-2 bg-purple-500 text-white rounded-xl font-semibold hover:bg-purple-400 disabled:opacity-40">{busy?"...":"Contribute"}</button>
                  </div>
                )}
                {goalMet && !campaign.withdrawn && address?.toLowerCase()===campaign.creator.toLowerCase() && (
                  <button onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "withdraw", args: [BigInt(viewId)] })} disabled={busy} className="w-full py-2 bg-green-500 text-black font-bold rounded-xl hover:bg-green-400 disabled:opacity-40">{busy?"...":"Withdraw Funds"}</button>
                )}
                {ended && !goalMet && myContrib && myContrib > 0n && (
                  <button onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "refund", args: [BigInt(viewId)] })} disabled={busy} className="w-full py-2 bg-gray-700 text-white font-bold rounded-xl hover:bg-gray-600 disabled:opacity-40">{busy?"...":"Get Refund"}</button>
                )}
              </div>
            )}
          </div>
        )}
      </main>

      <footer className="border-t border-gray-800 py-4 text-center text-gray-600 text-xs">
        Built on <a href="https://arc.network" target="_blank" rel="noopener noreferrer" className="text-purple-400 hover:underline">Arc Network</a>
      </footer>
    </div>
  );
}
