import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { VaultProgram } from "../target/types/vault_program";
import { expect } from "chai";

describe("vault_program", () => {
  // Configure the client to use the local cluster.

  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = anchor.workspace.VaultProgram as Program<any>;

  const authority = provider.wallet;
  const user = anchor.web3.Keypair.generate();

  let vaultPda: anchor.web3.PublicKey;

  let vaultBump: number;

  before(async () => {
    const sig = await provider.connection.requestAirdrop(
      user.publicKey,
      10 * anchor.web3.LAMPORTS_PER_SOL,
    );

    await provider.connection.confirmTransaction(sig);

    [vaultPda, vaultBump] = anchor.web3.PublicKey.findProgramAddressSync(
      [Buffer.from("vault")],
      program.programId,
    );
  });

  it("initialize", async () => {
    await program.methods
      .initialize()
      .accounts({
        vault: vaultPda,
        authority: authority.publicKey,
        SystemProgram: anchor.web3.SystemProgram.programId,
      })
      .rpc();

    const vaultAccount = await program.account.vault.fetch(vaultPda);
    expect(vaultAccount.authority.toBase58()).to.equal(
      authority.publicKey.toBase58(),
    );
  });

  it("deposits sol", async () => {
    const depositAmount = 0.5 * anchor.web3.LAMPORTS_PER_SOL;

    const vaultBalanceBefore = await provider.connection.getBalance(vaultPda);

    await program.methods
      .deposit(new anchor.BN(depositAmount))
      .accounts({
        vault: vaultPda,
        user: user.publicKey,
        SystemProgram: anchor.web3.SystemProgram.programId,
      })
      .signers([user])
      .rpc();

    const vaultBalanceAfter = await provider.connection.getBalance(vaultPda);

    expect(vaultBalanceAfter).to.equal(vaultBalanceBefore + depositAmount);
  });

  it("withdraw sol", async () => {
    const withdrawAccount = 0.2 * anchor.web3.LAMPORTS_PER_SOL;

    const authorityBalanceBefore = await provider.connection.getBalance(
      authority.publicKey,
    );

    await program.methods
      .withdraw(new anchor.BN(withdrawAccount))
      .accounts({
        vault: vaultPda,
        authority: authority.publicKey,
        SystemProgram: anchor.web3.SystemProgram.programId,
      })
      .rpc();

    const authorityBalanceAfter = await provider.connection.getBalance(
      authority.publicKey,
    );

    expect(authorityBalanceAfter).to.be.greaterThan(authorityBalanceBefore);
  });
});
