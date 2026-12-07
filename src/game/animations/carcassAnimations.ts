import Phaser from "phaser";

export default class CarcassAnimation {
    static create(scene: Phaser.Scene): void {

        if (!scene.anims.exists('carcass-run')) {
            scene.anims.create({
                key: 'carcass-run',
                frames: scene.anims.generateFrameNumbers(
                    'carcass-run',
                    {start: 0, end: 10}
                ),
                frameRate: 12, 
                repeat: -1
            });
        }

        if (!scene.anims.exists('carcass-fall')) {
            scene.anims.create({
                key: 'carcass-fall',
                frames: scene.anims.generateFrameNumbers(
                    'carcass-fall',
                    {start: 0, end: 3}
                ),
                frameRate: 8,
                repeat: 0
            });
        }
    }

}