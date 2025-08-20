import { BeforeInsert, Entity, JoinColumn, OneToOne, PrimaryColumn } from "typeorm";
import WalletModel from "./wallet";
import sha256 from "../core/sha256";
import { v4 as uuidv4 } from "uuid";

@Entity({ name: "authenticate" })
export default class Authenticate {
  @PrimaryColumn({ type: "text" })
  token: string;

  @OneToOne(() => WalletModel, { nullable: false, eager: true })
  @JoinColumn({ name: "address" })
  wallet: WalletModel;

  // ------- Hooks -------
  @BeforeInsert()
  beforeInsert() {
    this.token = sha256(uuidv4());
  }

  // ------- Methods -------
  public toJSON() {
    return {
      token: this.token,
      wallet: this.wallet.toJSON()
    };
  }
}
