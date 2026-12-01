import Phaser from "phaser";

export default class CarcassRandomEvent extends Phaser.Physics.Arcade.Sprite{
    private onTarget: boolean = false;

    constructor(scene: Phaser.Scene, x: number, y:number) {
        super(scene, x, y, 'carcass-run');

        scene.add.existing(this);
        scene.physics.add.existing(this);
        this.setCollideWorldBounds(false);
    }

    async runTo(targetX: number, targetY = this.y): Promise<void> {
        this.play('carcass-run');
        const distance = Phaser.Math.Distance.Between(
            this.x,
            this.y,
            targetX,
            targetY,
        );
        const duration = distance / 0.7;
        await new Promise<void> (resolve=> {

            this.scene.tweens.add({
                targets: this, 
                x: targetX,
                y: targetY,
                duration,
                ease: 'Linear',
                onComplete: () => resolve()
            });
        });
    }

    reachTarget(): void {
        if (this.onTarget) return;

        this.onTarget = true;

        this.scene.tweens.killTweensOf(this);

        this.setVelocity(0, 0);
        this.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
            this.scene.tweens.add({
                targets: this,
                alpha: 0,
                duration: 600,
                ease: 'Power2',
                onComplete: () => this.destroy(),
            });
        });
        this.play('carcass-fall');
    }
}