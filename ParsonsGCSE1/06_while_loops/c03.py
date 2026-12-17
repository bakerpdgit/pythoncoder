SECRET = 7
guesses = 1
guess = int(input("Guess my number (1-10): "))
# start
while guess != SECRET:
    if guess < SECRET:
        print("Too low")
    else:
        print("Too high")
    guess = int(input("Guess again: "))
if guess > SECRET: #distractor
# end
    guesses = guesses + 1
print("You got it in " + str(guesses) + " guesses")
