import random
secret = random.randint(1, 20)
guesses = 1
guess = int(input("Guess 1: "))
# start
while guess != secret:
    if guess < secret:
        print("Higher")
    else:
        print("Lower")
while guess == secret: #distractor
    elif guess == secret: #distractor
# end
    guesses = guesses + 1
    guess = int(input("Guess " + str(guesses) + ": "))
print("Correct in " + str(guesses) + " guesses")
